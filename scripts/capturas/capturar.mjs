// Fotografa todas as telas da EverMetical num telemóvel (390x844) com Chromium real.
// Uso: BASE=http://127.0.0.1:5173 SAIDA=capturas node capturar.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { semearNaPagina } from './semear.mjs'

const BASE = process.env.BASE ?? 'http://127.0.0.1:5173'
const SAIDA = process.env.SAIDA ?? 'capturas'
mkdirSync(SAIDA, { recursive: true })

const registo = []
let contador = 0
const nota = (texto) => {
  registo.push(texto)
  console.log(texto)
}

const opcoes = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'pt-MZ',
  timezoneId: 'Africa/Maputo',
  colorScheme: 'light',
}

const pausa = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function assentar(page) {
  await page.waitForLoadState('domcontentloaded')
  await pausa(700)
  // Desliga animações para as capturas saírem estáveis.
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' })
}

/** Altura total do conteúdo, incluindo o que fica dentro de um contentor com scroll. */
async function alturaTotal(page) {
  return page.evaluate(() => {
    let maior = 0
    for (const el of document.querySelectorAll('body *')) {
      const estilo = getComputedStyle(el)
      if (/(auto|scroll)/.test(estilo.overflowY) && el.scrollHeight > el.clientHeight + 4) {
        maior = Math.max(maior, el.scrollHeight - el.clientHeight)
      }
    }
    const documento = document.documentElement.scrollHeight - window.innerHeight
    return window.innerHeight + Math.max(maior, documento, 0)
  })
}

// A barra de navegação é fixa: para a captura sair completa e com a barra no fundo (como no
// telemóvel), o ecrã é "esticado" até caber todo o conteúdo e depois volta ao tamanho normal.
async function foto(page, nome, esticar = true) {
  contador += 1
  const ficheiro = `${String(contador).padStart(2, '0')}-${nome}.png`
  try {
    const altura = esticar ? Math.min(await alturaTotal(page), 9000) : opcoes.viewport.height
    await page.setViewportSize({ width: opcoes.viewport.width, height: Math.max(altura, opcoes.viewport.height) })
    await pausa(350)
    await page.screenshot({ path: `${SAIDA}/${ficheiro}` })
    nota(`ok    ${ficheiro} (${altura} px)`)
  } catch (erro) {
    nota(`FALHA ${ficheiro}: ${erro.message.split('\n')[0]}`)
  } finally {
    await page.setViewportSize(opcoes.viewport).catch(() => undefined)
    await pausa(150)
  }
}

/** Clica no primeiro elemento visível cujo nome acessível ou texto corresponde. */
async function clicar(page, padroes, descricao) {
  for (const padrao of padroes) {
    for (const papel of ['button', 'link', 'tab', 'radio', 'checkbox']) {
      const alvo = page.getByRole(papel, { name: padrao }).first()
      if (await alvo.isVisible().catch(() => false)) {
        try {
          await alvo.click({ timeout: 4000 })
          await pausa(500)
          return true
        } catch {
          /* tenta o seguinte */
        }
      }
    }
    const texto = page.getByText(padrao).first()
    if (await texto.isVisible().catch(() => false)) {
      try {
        await texto.click({ timeout: 4000 })
        await pausa(500)
        return true
      } catch {
        /* tenta o seguinte */
      }
    }
  }
  nota(`salto  não encontrei: ${descricao ?? padroes.join(' | ')}`)
  return false
}

async function irPara(page, rota) {
  await page.goto(`${BASE}/#${rota}`)
  await page.reload()
  await assentar(page)
}

async function novoContexto(browser) {
  const context = await browser.newContext(opcoes)
  const page = await context.newPage()
  page.on('pageerror', (erro) => nota(`erro-pagina ${erro.message.split('\n')[0]}`))
  return { context, page }
}

const browser = await chromium.launch()

// ───────── A. Primeira abertura (sem dados) ─────────
{
  const { context, page } = await novoContexto(browser)
  await page.goto(BASE)
  await assentar(page)
  await foto(page, 'primeira-abertura-apresentacao')
  if (await clicar(page, [/^Começar$/], 'Começar')) {
    await assentar(page)
    await foto(page, 'primeira-abertura-beneficio-1')
    for (let i = 2; i <= 3; i += 1) {
      if (await clicar(page, [/^Seguinte$/], 'Seguinte')) await foto(page, `primeira-abertura-beneficio-${i}`)
    }
    if (await clicar(page, [/^Continuar$/], 'Continuar')) {
      await assentar(page)
      await foto(page, 'conta-como-queres-comecar')
      if (await clicar(page, [/Criar conta/], 'Criar conta')) {
        await foto(page, 'conta-criar')
        if (await clicar(page, [/Já tenho conta/], 'Já tenho conta')) {
          await foto(page, 'conta-entrar')
          if (await clicar(page, [/Esqueci a palavra-passe/], 'Esqueci')) await foto(page, 'conta-recuperar')
        }
      }
    }
  }
  await context.close()
}

// ───────── B. Configuração inicial (sem conta) ─────────
{
  const { context, page } = await novoContexto(browser)
  await page.goto(BASE)
  await assentar(page)
  await clicar(page, [/^Começar$/])
  await clicar(page, [/^Saltar$/, /^Continuar$/])
  await assentar(page)
  if (await clicar(page, [/Continuar sem conta/], 'Continuar sem conta')) {
    await assentar(page)
    await foto(page, 'configuracao-rapida')
    // Preenchida, para ver o botão activo.
    await page.locator('#nome-rapido').fill('Lidson').catch(() => undefined)
    await page.locator('#saldo-rapido').fill('2500').catch(() => undefined)
    await foto(page, 'configuracao-rapida-preenchida')
    if (await clicar(page, [/Configuração detalhada/], 'Configuração detalhada')) {
      await assentar(page)
      await foto(page, 'configuracao-detalhada-nome')
      await page.getByRole('textbox').first().fill('Lidson').catch(() => undefined)
      if (await clicar(page, [/^Continuar$/, /^Seguinte$/], 'avançar nome')) {
        await foto(page, 'configuracao-detalhada-dinheiro')
        await page.getByLabel(/Carteira/).first().fill('2000').catch(() => undefined)
        await page.getByLabel('M-Pesa').first().fill('3000').catch(() => undefined)
        await foto(page, 'configuracao-detalhada-dinheiro-preenchido')
        if (await clicar(page, [/^Continuar$/, /^Seguinte$/], 'avançar dinheiro')) {
          await foto(page, 'configuracao-detalhada-categorias')
          await clicar(page, [/Alimentação/])
          await clicar(page, [/Transporte/])
          await clicar(page, [/Habitação/])
          await foto(page, 'configuracao-detalhada-categorias-escolhidas')
          if (await clicar(page, [/Ajuda-me a escolher/], 'Ajuda-me a escolher')) {
            await foto(page, 'configuracao-ajuda-pergunta-1')
          }
        }
      }
    }
  }
  await context.close()
}

// ───────── C. A app com dados ─────────
const { context, page } = await novoContexto(browser)
await page.goto(BASE)
await assentar(page)
const relatorio = await page.evaluate(semearNaPagina)
relatorio.forEach((linha) => nota(`semente ${linha}`))
await page.reload()
await assentar(page)

const rotas = [
  ['inicio', '/'],
  ['movimentos', '/movimentos'],
  ['orcamentos', '/orcamentos'],
  ['contas', '/contas'],
  ['mais', '/mais'],
  ['dividas', '/mais/dividas'],
  ['xitique', '/mais/xitique'],
  ['poupanca', '/mais/poupanca'],
  ['relatorios', '/mais/relatorios'],
  ['configuracoes', '/mais/configuracoes'],
  ['adicionar', '/adicionar'],
  ['distribuir', '/distribuir'],
  ['colar-sms', '/colar-sms'],
]
for (const [nome, rota] of rotas) {
  await irPara(page, rota)
  await foto(page, `app-${nome}`)
}

// Detalhe do desafio de poupança e histórico.
await irPara(page, '/mais/poupanca')
if (await clicar(page, [/Férias em Tofo/], 'desafio')) {
  await assentar(page)
  await foto(page, 'app-poupanca-desafio')
  const endereco = page.url()
  nota(`info   url do desafio: ${endereco.split('#')[1] ?? endereco}`)
  await page.goto(`${endereco.replace(/\/?$/, '')}/historico`)
  await page.reload()
  await assentar(page)
  await foto(page, 'app-poupanca-historico')
}

// Editar um movimento.
await irPara(page, '/movimentos')
if (await clicar(page, [/Mercado central/, /Compras da semana/], 'movimento')) {
  await assentar(page)
  await foto(page, 'app-editar-movimento')
}

// Folhas e formulários dentro de cada ecrã.
const folhas = [
  ['/contas', 'contas-nova-conta', [/Adicionar conta|Nova conta/]],
  ['/mais/dividas', 'dividas-nova', [/Registar uma dívida/]],
  ['/mais/xitique', 'xitique-novo', [/Novo grupo|Criar grupo|Novo Xitique|Adicionar/]],
  ['/mais/poupanca', 'poupanca-novo-desafio', [/Novo desafio|Criar desafio/]],
  ['/orcamentos', 'orcamentos-novo-envelope', [/Novo envelope|Adicionar envelope|Novo/]],
]
for (const [rota, nome, padroes] of folhas) {
  await irPara(page, rota)
  if (await clicar(page, padroes, nome)) {
    await pausa(400)
    await foto(page, `app-${nome}`)
  }
}

// Dívidas: separador "Devem-me".
await irPara(page, '/mais/dividas')
if (await clicar(page, [/Devem-me|Devem me|Te devem/], 'separador devem-me')) await foto(page, 'app-dividas-devem-me')

// Configurações: secções com painéis.
await irPara(page, '/mais/configuracoes')
await page.locator('summary', { hasText: /Cópias em ficheiro/ }).click().catch(() => undefined)
await foto(page, 'app-configuracoes-copias-em-ficheiro')
if (await clicar(page, [/Fazer cópia/], 'Fazer cópia')) await foto(page, 'app-configuracoes-fazer-copia')

await irPara(page, '/mais/configuracoes')
if (await clicar(page, [/Criar PIN/], 'Criar PIN')) {
  await foto(page, 'app-configuracoes-criar-pin')
  await page.locator('#pin-novo').fill('1234').catch(() => undefined)
  await page.locator('#pin-repetir').fill('1234').catch(() => undefined)
  await foto(page, 'app-configuracoes-criar-pin-preenchido')
  const enviar = page.locator('form', { has: page.locator('#pin-novo') }).locator('button[type="submit"]').first()
  if (await enviar.isVisible().catch(() => false)) {
    await enviar.click().catch(() => undefined)
    await pausa(1200)
    await foto(page, 'app-configuracoes-pin-activo')
    await page.reload()
    await assentar(page)
    await foto(page, 'app-ecra-bloqueado', false)
  } else {
    nota('salto  não encontrei o botão para guardar o PIN')
  }
}

await context.close()
await browser.close()
writeFileSync(`${SAIDA}/LEIA-ME.txt`, registo.join('\n') + '\n')
