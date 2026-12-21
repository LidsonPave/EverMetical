import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Banknote,
  BusFront,
  Clipboard,
  House,
  Landmark,
  Save,
  Tags,
  UtensilsCrossed,
  Wallet,
  Zap,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { isLocalDate } from '../../domain/dates'
import type { EviEvent, EviMessage } from '../../domain/evi/types'
import { formatMoney, formatMoneyInput, parseMoneyInput } from '../../domain/money'
import { defaultContext, type ServiceContext } from '../../domain/services/context'
import type { Ledger } from '../../domain/services/ledgerService'
import { adjustAccountBalance } from '../../domain/services/accountService'
import {
  checkSmsBalance,
  confirmSmsImport,
  prepareSms,
  type PreparedSms,
  type SmsBalanceCheck,
} from '../../domain/services/smsImportService'
import { balanceQuestion, choiceQuestion, fieldHint, smsMessage } from '../../domain/sms/present'
import type { Ambiguity, Field, MovementKind } from '../../domain/sms/types'
import { EviCard } from '../evi/EviCard'
import { EviText } from '../evi/EviText'
import { pauseAutoLock } from '../security/autoLockPause'
import type { TransactionNotice } from '../transactions/AddTransactionScreen'
import { useLedger } from '../transactions/useLedger'
import { takeSharedSms } from './sharedSms'

const INPUT_CLASS =
  'h-13 w-full rounded-2xl border border-border bg-surface px-4 text-base focus:border-primary focus:outline-none'

const KIND_LABEL: Record<MovementKind, string> = {
  expense: 'Despesa',
  income: 'Receita',
  transfer: 'Transferência',
}

/** De onde veio cada valor: a pessoa vê o que foi lido e o que foi sugerido (SMS §6.1). */
function Badge({ field }: { field: Field<unknown> }) {
  if (field.value === null || field.source === 'user') return null
  const needsReview = field.certainty === 'guess'
  const label = needsReview
    ? 'revê'
    : field.source === 'sms' || field.source === 'template'
      ? 'do SMS'
      : 'sugerido'
  return (
    <span
      data-review={needsReview}
      className={`ever-sms-badge rounded-full px-2 py-0.5 text-caption font-semibold ${needsReview ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary'}`}
    >
      {label}
    </span>
  )
}

function Label({
  htmlFor,
  children,
  field,
  step,
}: {
  htmlFor?: string
  children: ReactNode
  field?: Field<unknown>
  step?: number
}) {
  const content = (
    <>
      {step ? (
        <span aria-hidden="true" className="ever-step-number">
          {step}
        </span>
      ) : null}
      <span>{children}</span>
      {field ? <Badge field={field} /> : null}
    </>
  )
  return htmlFor ? (
    <label
      htmlFor={htmlFor}
      className="ever-field-label flex flex-wrap items-center gap-2 text-base font-semibold"
    >
      {content}
    </label>
  ) : (
    <span className="ever-field-label flex flex-wrap items-center gap-2 text-base font-semibold">
      {content}
    </span>
  )
}

function Hint({
  ambiguities,
  kinds,
}: {
  ambiguities: readonly Ambiguity[]
  kinds: Ambiguity['kind'][]
}) {
  const ambiguity = ambiguities.find((item) => kinds.includes(item.kind))
  const text = ambiguity ? fieldHint(ambiguity) : null
  return text ? <p className="text-sm leading-relaxed text-muted">{text}</p> : null
}

interface ReviewProps {
  prepared: PreparedSms
  ledger: Ledger
  context: ServiceContext
  onReject: () => void
}

/** Revisão da proposta (SMS §11): tudo visível e editável; só grava ao confirmar. */
function SmsReview({ prepared, ledger, context, onReject }: ReviewProps) {
  const navigate = useNavigate()
  const { proposal, refHash } = prepared
  const accounts = ledger.accounts.filter((account) => account.status === 'active')
  const expenseCategories = ledger.categories.filter(
    (category) => category.type === 'expense' && category.status === 'active' && !category.isSystem,
  )
  const origins = ledger.categories.filter(
    (category) => category.type === 'income' && category.status === 'active',
  )

  const [kind, setKind] = useState<MovementKind | null>(proposal.kind.value)
  const [loan, setLoan] = useState(false)
  const [amountText, setAmountText] = useState(
    proposal.amount.value === null ? '' : formatMoneyInput(proposal.amount.value),
  )
  const [accountId, setAccountId] = useState<string | null>(proposal.accountId.value)
  const [toAccountId, setToAccountId] = useState<string | null>(proposal.toAccountId.value)
  const [categoryId, setCategoryId] = useState<string | null>(proposal.categoryId.value)
  const [originId, setOriginId] = useState<string | null>(proposal.originId.value)
  // A pessoa respondeu à pergunta de tipo (serve para as sugestões personalizadas, D61).
  const [answeredKind, setAnsweredKind] = useState(false)
  const [originName, setOriginName] = useState('')
  const [date, setDate] = useState(proposal.date.value ?? ledger.snapshot.today)
  const [note, setNote] = useState(proposal.description.value ?? '')
  const [feeOn, setFeeOn] = useState(proposal.fee.value !== null)
  const [feeCategoryId, setFeeCategoryId] = useState<string | null>(null)
  const [edited, setEdited] = useState<ReadonlySet<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Depois de gravar: o saldo do SMS não bate com a app (DS4).
  const [balance, setBalance] = useState<{
    check: SmsBalanceCheck
    notice: TransactionNotice
  } | null>(null)

  const touch = (name: string) => setEdited((previous) => new Set(previous).add(name))
  const shown = <T,>(name: string, value: Field<T>): Field<T> =>
    edited.has(name) ? { ...value, source: 'user' } : value

  const amount = amountText.trim() === '' ? null : parseMoneyInput(amountText)
  const feeAmount = proposal.fee.value
  const choice = proposal.ambiguities
    .map((ambiguity) => choiceQuestion(ambiguity, proposal))
    .find((question) => question !== null)

  if (balance) {
    const done = () => void navigate('/movimentos', { replace: true, state: balance.notice })
    const fix = async () => {
      setSaving(true)
      setError(null)
      try {
        await adjustAccountBalance(
          { accountId: balance.check.accountId, actualBalance: balance.check.smsBalance },
          context,
        )
        done()
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível corrigir o saldo.')
        setSaving(false)
      }
    }
    return (
      <section
        aria-label="Saldo do SMS"
        className="ever-sms-question flex flex-col gap-3 rounded-3xl border border-border bg-surface p-5"
      >
        <p>
          <span className="font-semibold text-primary">Evi: </span>
          <EviText text={balanceQuestion(balance.check)} />
        </p>
        <p className="text-sm text-muted">
          A diferença fica registada como ajuste do saldo: não conta como receita nem como despesa.
        </p>
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <Button disabled={saving} onClick={() => void fix()}>
          {saving ? 'A corrigir…' : `Corrigir para ${formatMoney(balance.check.smsBalance)}`}
        </Button>
        <Button variant="text" disabled={saving} onClick={done}>
          Deixar assim
        </Button>
      </section>
    )
  }

  if (loan) {
    return (
      <EviCard
        message={{
          id: 'sms.loan',
          kind: 'feedback',
          tone: 'neutral',
          text: [
            'Os empréstimos registam-se em Dívidas: assim não contam como receita nem como gasto do dia-a-dia.',
          ],
          actions: [{ label: 'Abrir Dívidas', intent: { type: 'navigate', to: '/mais/dividas' } }],
          repeat: 'always',
        }}
      />
    )
  }

  // A resposta habitual aparece primeiro e em destaque, mas a pessoa tem sempre de escolher.
  const suggested = choice?.options.find((option) => option.id === proposal.suggestedKind)
  const options = choice
    ? [...choice.options].sort(
        (a, b) => Number(b.id === suggested?.id) - Number(a.id === suggested?.id),
      )
    : []

  if (kind === null && choice) {
    return (
      <section
        aria-label="Pergunta da Evi"
        className="ever-sms-question flex flex-col gap-3 rounded-3xl border border-border bg-surface p-5"
      >
        <h2 className="text-lg font-bold">Ajuda-me a identificar o movimento</h2>
        <p className="leading-relaxed">
          <EviText text={choice.text} />
        </p>
        <p className="text-sm text-muted">Escolhe apenas a opção que corresponde ao SMS.</p>
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <Button
              key={option.id}
              variant="text"
              className="border border-border bg-surface text-left"
              onClick={() => {
                if (option.id === 'loan') {
                  setLoan(true)
                  return
                }
                setKind(option.id)
                setAnsweredKind(true)
                // O dinheiro ENTROU na conta do SMS: numa transferência, essa conta é o destino.
                if (option.id === 'transfer' && proposal.extraction.direction === 'in') {
                  setToAccountId(proposal.accountId.value)
                  const cash = accounts.filter((account) => account.type === 'cash')
                  setAccountId(
                    proposal.extraction.operation === 'deposit' && cash.length === 1
                      ? (cash[0]?.id ?? null)
                      : null,
                  )
                }
              }}
            >
              <span className="inline-flex w-full items-center justify-between gap-2">
                {option.label}
                {option.id === suggested?.id ? (
                  <span className="text-caption text-muted">Sugestão</span>
                ) : null}
              </span>
            </Button>
          ))}
        </div>
        <Button variant="text" onClick={onReject}>
          Rejeitar
        </Button>
      </section>
    )
  }

  const missing: string[] = []
  if (kind === null) missing.push('o tipo')
  if (amount === null || amount === 0) missing.push('o valor')
  if (accountId === null) missing.push('a conta')
  if (kind === 'transfer' && (toAccountId === null || toAccountId === accountId)) {
    missing.push('a conta de destino')
  }
  if (kind === 'expense' && categoryId === null) missing.push('a categoria')
  if (kind === 'income' && originId === null && originName.trim() === '') missing.push('a origem')
  if (!isLocalDate(date)) missing.push('a data')
  if (feeOn && feeAmount !== null && feeCategoryId === null) missing.push('a categoria da taxa')

  const confirm = async () => {
    if (missing.length > 0 || kind === null || amount === null || accountId === null) return
    setSaving(true)
    setError(null)
    try {
      await confirmSmsImport(
        {
          kind,
          amount,
          accountId,
          ...(kind === 'transfer' && toAccountId ? { toAccountId } : {}),
          ...(kind === 'expense' && categoryId ? { categoryId } : {}),
          ...(kind === 'income'
            ? { origin: originId ? { categoryId: originId } : { originName: originName.trim() } }
            : {}),
          date,
          note,
          ...(feeOn && feeAmount !== null && feeCategoryId
            ? { fee: { amount: feeAmount, categoryId: feeCategoryId } }
            : {}),
          provider: proposal.extraction.provider,
          refHash,
          learning: { extraction: proposal.extraction, answeredKind },
        },
        context,
      )
      const event: EviEvent =
        kind === 'expense'
          ? { type: 'recorded', kind, categoryId: categoryId ?? '', amount, date }
          : kind === 'income'
            ? { type: 'recorded', kind, amount, date }
            : {
                type: 'recorded',
                kind,
                amount,
                date,
                fromAccountId: accountId,
                toAccountId: toAccountId ?? '',
              }
      const notice: TransactionNotice = { evi: event }
      // O SMS fala do saldo da conta do operador: só se ela entrou neste movimento.
      const smsAccount = proposal.accountId.value
      const smsBalance = proposal.balance.value
      const check =
        smsAccount !== null &&
        smsBalance !== null &&
        (smsAccount === accountId || (kind === 'transfer' && smsAccount === toAccountId))
          ? await checkSmsBalance({ accountId: smsAccount, smsBalance, date }, context).catch(
              () => null,
            )
          : null
      if (check) {
        setBalance({ check, notice })
        setSaving(false)
        return
      }
      void navigate('/movimentos', { replace: true, state: notice })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível guardar.')
      setSaving(false)
    }
  }

  // Os passos numerados aparecem apenas quando o SMS ainda exige revisão cuidadosa.
  const reviewStep = (number: number): number | undefined =>
    proposal.confidence === 'high' ? undefined : number

  const reviewCount = missing.length
  const statusText =
    reviewCount === 0
      ? 'Tudo pronto. Confirma os dados e guarda o movimento.'
      : `Falta: ${missing.join(', ')}.`

  const accountChips = (
    selected: string | null,
    onSelect: (id: string) => void,
    exclude?: string | null,
  ) => (
    <div className="flex flex-wrap gap-2">
      {accounts
        .filter((account) => account.id !== exclude)
        .map((account) => (
          <Chip
            key={account.id}
            selected={selected === account.id}
            onClick={() => onSelect(account.id)}
          >
            <span className="inline-flex items-center gap-2">
              {account.type === 'cash' ? (
                <Wallet size={18} aria-hidden="true" />
              ) : (
                <Landmark size={18} aria-hidden="true" />
              )}
              {account.name}
            </span>
          </Chip>
        ))}
    </div>
  )

  return (
    <form
      noValidate
      aria-label="Rever movimento"
      onSubmit={(event) => {
        event.preventDefault()
        void confirm()
      }}
      className="ever-sms-review flex flex-col gap-5 rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold">Confirma os dados</h2>

      <fieldset className="ever-sms-field flex flex-col gap-2">
        <legend className="mb-1">
          <Label step={reviewStep(1)} field={shown('kind', proposal.kind)}>
            Tipo de movimento
          </Label>
        </legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(KIND_LABEL) as MovementKind[]).map((option) => (
            <Chip
              key={option}
              selected={kind === option}
              onClick={() => {
                setKind(option)
                touch('kind')
              }}
            >
              <span className="inline-flex items-center gap-2">
                {option === 'expense' ? (
                  <BadgeCheck aria-hidden="true" size={18} />
                ) : option === 'income' ? (
                  <Banknote aria-hidden="true" size={18} />
                ) : (
                  <ArrowLeftRight aria-hidden="true" size={18} />
                )}
                {KIND_LABEL[option]}
              </span>
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="ever-sms-field flex flex-col gap-1.5">
        <Label step={reviewStep(4)} htmlFor="sms-valor" field={shown('amount', proposal.amount)}>
          Valor
        </Label>
        <div className="ever-sms-input flex items-center gap-2 rounded-2xl border border-border px-4 focus-within:border-primary">
          <input
            id="sms-valor"
            aria-label="Valor"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amountText}
            onChange={(event) => {
              setAmountText(event.target.value)
              touch('amount')
            }}
            className="h-13 min-w-0 grow bg-transparent text-lg font-bold focus:outline-none"
          />
          <span className="font-semibold text-muted">MT</span>
        </div>
        <Hint ambiguities={proposal.ambiguities} kinds={['amount']} />
      </div>

      <fieldset className="ever-sms-field flex flex-col gap-2">
        <legend className="mb-1">
          <Label step={reviewStep(2)} field={shown('account', proposal.accountId)}>
            {kind === 'income' ? 'Em que conta entrou?' : 'De que conta saiu?'}
          </Label>
        </legend>
        {accountChips(accountId, (id) => {
          setAccountId(id)
          touch('account')
        })}
        <Hint ambiguities={proposal.ambiguities} kinds={['account']} />
      </fieldset>

      {kind === 'transfer' ? (
        <fieldset className="ever-sms-field flex flex-col gap-2">
          <legend className="mb-1">
            <Label field={shown('toAccount', proposal.toAccountId)}>Para que conta foi?</Label>
          </legend>
          {accountChips(
            toAccountId,
            (id) => {
              setToAccountId(id)
              touch('toAccount')
            },
            accountId,
          )}
          <p className="text-sm text-muted">Uma transferência não é receita nem despesa.</p>
        </fieldset>
      ) : null}

      {kind === 'expense' ? (
        <fieldset className="ever-sms-field flex flex-col gap-2">
          <legend className="mb-1">
            <Label step={reviewStep(3)} field={shown('category', proposal.categoryId)}>
              Em que gastaste?
            </Label>
          </legend>
          <div className="flex flex-wrap gap-2">
            {expenseCategories.map((category) => (
              <Chip
                key={category.id}
                selected={categoryId === category.id}
                onClick={() => {
                  setCategoryId(category.id)
                  touch('category')
                }}
              >
                <span className="inline-flex items-center gap-2">
                  {/aliment|mercado|comida|refei/i.test(category.name) ? (
                    <UtensilsCrossed size={18} aria-hidden="true" />
                  ) : /transporte|chapa|taxi|autocarro/i.test(category.name) ? (
                    <BusFront size={18} aria-hidden="true" />
                  ) : /casa|renda|habit/i.test(category.name) ? (
                    <House size={18} aria-hidden="true" />
                  ) : /energia|electri|água|agua/i.test(category.name) ? (
                    <Zap size={18} aria-hidden="true" />
                  ) : (
                    <Tags size={18} aria-hidden="true" />
                  )}
                  {category.name}
                </span>
              </Chip>
            ))}
          </div>
          <Hint ambiguities={proposal.ambiguities} kinds={['category']} />
          {proposal.categoryId.source === 'learned' && !edited.has('category') ? (
            <p className="text-sm text-muted">Com base nas tuas escolhas anteriores.</p>
          ) : null}
        </fieldset>
      ) : null}

      {kind === 'income' ? (
        <fieldset className="ever-sms-field flex flex-col gap-2">
          <legend className="mb-1 text-base font-semibold">De onde veio?</legend>
          <div className="flex flex-wrap gap-2">
            {origins.map((origin) => (
              <Chip
                key={origin.id}
                selected={originId === origin.id}
                onClick={() => {
                  setOriginId(origin.id)
                  setOriginName('')
                  touch('origin')
                }}
              >
                {origin.name}
              </Chip>
            ))}
          </div>
          <input
            aria-label="Outra origem"
            type="text"
            placeholder="Outra origem (ex.: Biscates)"
            value={originName}
            onChange={(event) => {
              setOriginName(event.target.value)
              setOriginId(null)
              touch('origin')
            }}
            className={INPUT_CLASS}
          />
          {proposal.originId.source === 'learned' && !edited.has('origin') ? (
            <p className="text-sm text-muted">Com base nas tuas escolhas anteriores.</p>
          ) : null}
        </fieldset>
      ) : null}

      <div className="ever-sms-field flex flex-col gap-1.5">
        <Label step={reviewStep(5)} htmlFor="sms-data" field={shown('date', proposal.date)}>
          Data
        </Label>
        <input
          id="sms-data"
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value)
            touch('date')
          }}
          className={INPUT_CLASS}
        />
        <Hint ambiguities={proposal.ambiguities} kinds={['date']} />
      </div>

      <div className="ever-sms-field flex flex-col gap-1.5">
        <Label step={reviewStep(6)} htmlFor="sms-nota" field={shown('note', proposal.description)}>
          Descrição
        </Label>
        <input
          id="sms-nota"
          type="text"
          value={note}
          onChange={(event) => {
            setNote(event.target.value)
            touch('note')
          }}
          className={INPUT_CLASS}
        />
      </div>

      {feeAmount !== null ? (
        <div className="flex flex-col gap-2 rounded-xl bg-background p-3">
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={feeOn}
              onChange={(event) => setFeeOn(event.target.checked)}
              className="size-5 accent-primary"
            />
            <span className="font-semibold">
              Registar também a taxa de {formatMoney(feeAmount)}
            </span>
          </label>
          {feeOn ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Categoria da taxa">
              {expenseCategories.map((category) => (
                <Chip
                  key={category.id}
                  selected={feeCategoryId === category.id}
                  onClick={() => setFeeCategoryId(category.id)}
                >
                  {category.name}
                </Chip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {proposal.similar ? (
        <p className="rounded-xl bg-warning/10 p-3 text-sm">
          <span className="font-semibold">Evi: </span>
          já tens um movimento parecido nesse dia. Confirma que não é o mesmo antes de registar.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {reviewCount > 0 ? (
        <p role="note" className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
          {statusText}
        </p>
      ) : (
        <p role="note" className="text-sm text-muted">
          Revê os dados antes de guardar.
        </p>
      )}
      <div className="ever-sms-actions flex flex-col gap-2">
        <Button type="submit" disabled={missing.length > 0 || saving}>
          <span className="inline-flex items-center justify-center gap-2">
            <Save aria-hidden="true" size={19} />
            {saving ? 'A registar…' : 'Confirmar movimento'}
          </span>
        </Button>
        <Button variant="text" onClick={onReject}>
          Rejeitar
        </Button>
      </div>
      <p className="text-center text-caption text-muted">Nada é guardado até confirmares.</p>
    </form>
  )
}

/**
 * Colar SMS (D59): colar → ler → proposta com a voz da Evi → revisão → confirmar. O texto do SMS
 * só existe na memória deste ecrã; nunca é guardado.
 */
export function PasteSmsScreen({ context = defaultContext }: { context?: ServiceContext }) {
  const { state, reload } = useLedger(context)
  const navigate = useNavigate()
  const location = useLocation()
  const [text, setText] = useState('')
  const [prepared, setPrepared] = useState<PreparedSms | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Partilhado a partir das mensagens (DS5): o texto vem do service worker, nunca do URL.
  const shareRequested = new URLSearchParams(location.search).get('partilha') === '1'
  const [sharing, setSharing] = useState(shareRequested)
  const shareTaken = useRef(false)
  useEffect(() => {
    if (!shareRequested || shareTaken.current) return
    shareTaken.current = true
    void navigate('/colar-sms', { replace: true })
    void (async () => {
      const shared = await takeSharedSms()
      if (shared === null) {
        setError('Não recebi o SMS partilhado. Copia-o e cola aqui.')
        setSharing(false)
        return
      }
      setText(shared)
      try {
        setPrepared(await prepareSms(shared, context))
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Não foi possível ler o SMS.')
      } finally {
        setSharing(false)
      }
    })()
  }, [shareRequested, navigate, context])

  const close = () => {
    setText('')
    setPrepared(null)
    // Aberto por partilha: não há ecrã da app para onde voltar.
    if (location.key === 'default' || shareTaken.current) void navigate('/movimentos')
    else void navigate(-1)
  }

  if (state.status === 'loading') return null
  if (state.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível abrir"
        message="Os teus dados continuam guardados neste dispositivo. Tenta novamente."
        onRetry={reload}
      />
    )
  }
  const { ledger } = state
  const today = ledger.snapshot.today
  const accountName = (id: string | null) =>
    ledger.accounts.find((account) => account.id === id)?.name ?? ''

  const read = async () => {
    setReading(true)
    setError(null)
    try {
      setPrepared(await prepareSms(text, context))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível ler o SMS.')
    } finally {
      setReading(false)
    }
  }

  const pasteFromClipboard = async () => {
    try {
      pauseAutoLock()
      setText(await navigator.clipboard.readText())
      setPrepared(null)
    } catch {
      setError('Não consegui ler a área de transferência. Mantém o dedo no campo e escolhe Colar.')
    }
  }

  const message: EviMessage | null = prepared
    ? smsMessage(prepared.proposal, accountName, prepared.duplicateOf, today)
    : null
  const blocked =
    prepared !== null && (prepared.duplicateOf !== null || prepared.proposal.confidence === 'none')

  return (
    <div className="ever-sms-screen mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 pt-4 pb-10">
      <header className="ever-sms-header flex items-center gap-2 py-1">
        <button
          type="button"
          aria-label="Fechar"
          onClick={close}
          className="flex size-11 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft aria-hidden="true" size={24} />
        </button>
        <h1 className="text-xl font-bold">Importar SMS</h1>
      </header>

      {prepared === null && sharing ? (
        <p role="status" className="text-muted">
          A receber o SMS partilhado…
        </p>
      ) : prepared === null ? (
        <>
          <EviCard
            message={{
              id: 'sms.intro',
              kind: 'empty',
              tone: 'neutral',
              text: [
                'Copia uma mensagem do teu banco, M-Pesa ou e-Mola. Vou tentar preencher o movimento para confirmares.',
              ],
              actions: [],
              repeat: 'always',
            }}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sms-texto" className="text-sm font-semibold">
              SMS
            </label>
            <textarea
              id="sms-texto"
              rows={4}
              maxLength={2000}
              autoComplete="off"
              spellCheck={false}
              placeholder="Ex.: Pagamento de 150,00 MT realizado..."
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="min-h-28 rounded-2xl border border-border bg-surface p-3 leading-relaxed focus:border-primary focus:outline-none"
            />
            <p className="text-sm leading-relaxed text-muted">
              O texto da mensagem não é guardado. Só registamos o movimento depois da tua
              confirmação.
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          {typeof navigator.clipboard?.readText === 'function' ? (
            <Button
              variant="text"
              className="border border-border"
              onClick={() => void pasteFromClipboard()}
            >
              <span className="inline-flex items-center gap-2">
                <Clipboard aria-hidden="true" size={18} />
                Colar
              </span>
            </Button>
          ) : null}
          <Button disabled={text.trim() === '' || reading} onClick={() => void read()}>
            {reading ? 'A ler…' : 'Ler SMS'}
          </Button>
        </>
      ) : (
        <>
          {message ? (
            <EviCard
              message={{
                ...message,
                title:
                  prepared.proposal.confidence === 'high'
                    ? ['Mensagem reconhecida']
                    : ['Vamos confirmar os dados'],
              }}
            />
          ) : null}
          {prepared.proposal.extraction.multiple ? (
            <p className="text-sm">
              <span className="font-semibold text-primary">Evi: </span>
              parece que colaste mais do que um SMS. Confirma que estes dados são do movimento
              certo, ou cola um de cada vez.
            </p>
          ) : null}
          {blocked ? (
            <div className="flex flex-col gap-2">
              {prepared.duplicateOf === null ? (
                <Link
                  to="/adicionar"
                  replace
                  className="flex min-h-12 items-center justify-center rounded-2xl bg-primary px-4 font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Registar manualmente
                </Link>
              ) : null}
              <Button
                variant="text"
                onClick={() => {
                  setText('')
                  setPrepared(null)
                }}
              >
                Tentar outra mensagem
              </Button>
            </div>
          ) : (
            <SmsReview
              key={prepared.refHash ?? text}
              prepared={prepared}
              ledger={ledger}
              context={context}
              onReject={close}
            />
          )}
        </>
      )}
    </div>
  )
}
