/**
 * analyzer.js — Symbol matching + Jungian analysis engine
 * Loads symbols.json and innerwork.json, analyzes dream transcripts
 * Returns structured analysis for storage and display
 */

const path = require('path')
const fs   = require('fs')

// ─── Load reference data ───────────────────────────────────────────────────────
const DATA_DIR = path.join(__dirname, '..', 'data')

function loadJSON(filename) {
  const p = path.join(DATA_DIR, filename)
  if (!fs.existsSync(p)) return []
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) }
  catch { return [] }
}

const SYMBOLS  = loadJSON('symbols.json')
const JUNGIAN  = loadJSON('jungian.json')

// Build a fast lookup: lowercase word → symbol entry
const SYMBOL_INDEX = {}
SYMBOLS.forEach(sym => {
  const key = sym.name.toLowerCase().trim()
  SYMBOL_INDEX[key] = sym
  // Also index common variants
  ;(sym.variants || []).forEach(v => {
    SYMBOL_INDEX[v.toLowerCase().trim()] = sym
  })
})

// ─── Jungian archetypes & their trigger words ─────────────────────────────────
const ARCHETYPE_TRIGGERS = {
  'Shadow':      ['dark', 'shadow', 'enemy', 'monster', 'villain', 'fear', 'evil', 'chase', 'chased', 'attack', 'anger', 'rage', 'strange', 'threatening'],
  'Anima':       ['woman', 'women', 'girl', 'goddess', 'feminine', 'mother', 'sister', 'lover', 'princess', 'queen', 'muse', 'beautiful'],
  'Animus':      ['man', 'men', 'boy', 'masculine', 'father', 'brother', 'hero', 'king', 'warrior', 'guide', 'authority'],
  'Self':        ['center', 'whole', 'complete', 'mandala', 'circle', 'gold', 'light', 'unity', 'peace', 'wholeness', 'divine'],
  'Persona':     ['mask', 'role', 'work', 'job', 'public', 'clothes', 'performance', 'pretend', 'social'],
  'Trickster':   ['trick', 'fool', 'chaos', 'joke', 'clown', 'unexpected', 'surprise', 'confusion', 'absurd'],
  'Wise Old Man':['elder', 'old', 'sage', 'wisdom', 'guide', 'teacher', 'mentor', 'grandfather', 'wizard'],
  'Great Mother':['earth', 'nature', 'birth', 'creation', 'nurture', 'womb', 'ocean', 'vast', 'containing'],
  'Hero':        ['quest', 'journey', 'battle', 'overcome', 'succeed', 'dragon', 'obstacle', 'sword', 'triumph']
}

// ─── Universal symbols (supplemental to the book) ─────────────────────────────
const UNIVERSAL_SYMBOLS = {
  water:    { meaning: 'unconscious, emotion, the depths of the psyche', archetype: 'Self' },
  fire:     { meaning: 'transformation, purification, vital energy, the spirit', archetype: 'Self' },
  snake:    { meaning: 'transformation, healing, the shadow, primal energy', archetype: 'Shadow' },
  house:    { meaning: 'the self, the psyche, areas of life', archetype: 'Self' },
  door:     { meaning: 'threshold, transition, opportunity, the unconscious', archetype: 'Self' },
  tree:     { meaning: 'the self, growth, connection between earth and sky', archetype: 'Self' },
  sun:      { meaning: 'consciousness, the ego, masculine principle, vitality', archetype: 'Animus' },
  moon:     { meaning: 'unconscious, feminine principle, cycles, reflection', archetype: 'Anima' },
  mountain: { meaning: 'aspiration, challenge, the higher self, the summit of achievement', archetype: 'Self' },
  bridge:   { meaning: 'transition, connection, crossing to new territory', archetype: 'Self' },
  child:    { meaning: 'the inner child, new beginnings, potential, innocence', archetype: 'Self' },
  death:    { meaning: 'transformation, ending, transition to new phase — rarely literal', archetype: 'Shadow' },
  flying:   { meaning: 'freedom, transcendence, liberation from earthly concerns', archetype: 'Self' },
  falling:  { meaning: 'loss of control, anxiety, surrender, letting go of ego', archetype: 'Shadow' },
  teeth:    { meaning: 'power, anxiety about loss, aggression, communication', archetype: 'Shadow' },
  road:     { meaning: 'life path, direction, choices ahead', archetype: 'Self' },
  school:   { meaning: 'unfinished learning, performance anxiety, social evaluation', archetype: 'Persona' },
  vehicle:  { meaning: 'the ego, direction of life, control (or lack of it)', archetype: 'Self' },
}

// ─── Main analysis function ───────────────────────────────────────────────────
async function analyzeDream(dream) {
  const text = (dream.transcript || dream.title || '').toLowerCase()
  if (!text || text.length < 10) return null

  const words = text.split(/\s+/).map(w => w.replace(/[^a-z]/g, ''))

  // ── Symbol matching ──────────────────────────────────────────────────────────
  const foundSymbols = []
  const seenSymbols  = new Set()

  // Check direct matches against symbol index
  words.forEach(w => {
    if (!w || w.length < 3) return
    const sym = SYMBOL_INDEX[w]
    if (sym && !seenSymbols.has(sym.name)) {
      seenSymbols.add(sym.name)
      foundSymbols.push({
        name:      sym.name,
        description: sym.description?.slice(0, 400) || '',
        archetype: sym.archetype || 'Unknown',
        relevance: 0.8,
        source:    'book_of_symbols'
      })
    }
  })

  // Check universal symbols
  Object.entries(UNIVERSAL_SYMBOLS).forEach(([key, val]) => {
    if (!seenSymbols.has(key) && (text.includes(key) || text.includes(key + 's'))) {
      seenSymbols.add(key)
      foundSymbols.push({
        name:      key.charAt(0).toUpperCase() + key.slice(1),
        description: val.meaning,
        archetype: val.archetype,
        relevance: 0.7,
        source:    'universal'
      })
    }
  })

  // ── Archetype detection ──────────────────────────────────────────────────────
  const archetypeScores = {}
  Object.entries(ARCHETYPE_TRIGGERS).forEach(([arch, triggers]) => {
    let score = 0
    triggers.forEach(t => {
      if (text.includes(t)) score += 1
    })
    if (score > 0) archetypeScores[arch] = score
  })

  const archetypes = Object.entries(archetypeScores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name)

  // ── Theme extraction ──────────────────────────────────────────────────────────
  const themes = extractThemes(text)

  // ── Jungian interpretation ────────────────────────────────────────────────────
  const jungianInsights = buildJungianInsights(archetypes, foundSymbols, text)

  // ── Active imagination prompt (from Inner Work) ───────────────────────────────
  const activeImaginationPrompt = buildActiveImaginationPrompt(
    dream.title || 'your dream',
    foundSymbols[0]?.name,
    archetypes[0]
  )

  return {
    symbols:    foundSymbols,
    archetypes,
    themes,
    jungian:    jungianInsights,
    activeImagination: activeImaginationPrompt,
    analyzed_at: new Date().toISOString()
  }
}

// ─── Theme extraction ─────────────────────────────────────────────────────────
const THEME_PATTERNS = {
  'Transformation':  /transform|change|become|turn into|shift|evolve|grow/,
  'Pursuit':         /chase|run|flee|escape|caught|follow|hunt/,
  'Loss':            /lost|lose|missing|gone|disappear|vanish/,
  'Discovery':       /find|discover|reveal|uncover|hidden|secret|realize/,
  'Connection':      /together|unite|meet|reunion|belong|join/,
  'Conflict':        /fight|battle|argument|war|clash|struggle|resist/,
  'Journey':         /travel|journey|road|path|quest|wander|arrive|depart/,
  'Threshold':       /door|gate|crossing|border|enter|exit|transition/,
  'Transcendence':   /fly|float|ascend|above|beyond|infinite|divine|sacred/,
}

function extractThemes(text) {
  return Object.entries(THEME_PATTERNS)
    .filter(([, pattern]) => pattern.test(text))
    .map(([theme]) => theme)
}

// ─── Jungian interpretive insights ───────────────────────────────────────────
function buildJungianInsights(archetypes, symbols, text) {
  const insights = []

  archetypes.forEach(arch => {
    switch (arch) {
      case 'Shadow':
        insights.push({
          title: 'Shadow encounter',
          body: 'This dream may be bringing unconscious material to the surface — aspects of yourself that have been rejected or unacknowledged. The threatening or disturbing elements are often projections of disowned qualities seeking integration. Rather than fighting them, consider what they represent within you.'
        })
        break
      case 'Anima':
      case 'Animus':
        insights.push({
          title: `${arch} — the inner ${arch === 'Anima' ? 'feminine' : 'masculine'}`,
          body: `The ${arch === 'Anima' ? 'feminine' : 'masculine'} figure in this dream often represents your contrasexual nature — the qualities of the opposite gender that live within you. This figure can serve as a bridge to the unconscious, acting as guide, muse, or mirror. Notice the quality of the relationship.`
        })
        break
      case 'Self':
        insights.push({
          title: 'Individuation signal',
          body: 'Images of wholeness, centrality, or the divine often mark moments when the Self — the totality of the psyche — is making itself known. Jung saw such dreams as milestones on the individuation journey. This may be a significant marker moment.'
        })
        break
      case 'Persona':
        insights.push({
          title: 'Persona pressure',
          body: 'Dreams featuring masks, performance, or social roles often signal tension between the authentic self and the face we present to the world. What role are you playing that may no longer fit?'
        })
        break
      case 'Trickster':
        insights.push({
          title: 'The Trickster at work',
          body: 'Chaos, unexpected reversals, and humor in dreams often signal the Trickster — an archetype that disrupts fixed attitudes and forces new perspectives. The joke may be on your current assumptions.'
        })
        break
      case 'Hero':
        insights.push({
          title: 'The Hero\'s trial',
          body: 'Obstacles and challenges in dreams can mirror the Hero archetype\'s path — the descent into difficulty as a precondition for transformation and return. What dragon is yours to face?'
        })
        break
    }
  })

  // Specific symbol insights
  if (text.includes('death') || text.includes('dying')) {
    insights.push({
      title: 'Death as transformation',
      body: 'In Jungian analysis, death in dreams almost never predicts literal death. It typically signals the end of an attitude, relationship, or phase of life — a necessary dissolution before something new can emerge. What needs to die in you?'
    })
  }

  if (text.includes('water') || text.includes('ocean') || text.includes('river')) {
    insights.push({
      title: 'Water — the unconscious',
      body: 'Water is the archetypal symbol of the unconscious itself. Its depth, clarity, turbulence, or stillness mirrors the condition of your inner life. Moving water often signals psychic energy in motion; still water, reflection and containment.'
    })
  }

  return insights
}

// ─── Active imagination prompt (Robert Johnson's four-step method) ─────────────
function buildActiveImaginationPrompt(dreamTitle, keySymbol, archetype) {
  return {
    step1_invitation: `Find a quiet moment. Close your eyes and return to ${dreamTitle}. Let the images be present without forcing them.`,
    step2_dialogue: keySymbol
      ? `Address ${keySymbol} directly: "What do you want from me? Why are you here?" Let it respond in whatever way comes — words, images, feeling. Do not censor.`
      : 'Choose the most charged image or figure from the dream and invite it into dialogue. Ask: "What are you? What do you want?"',
    step3_ethics: 'Notice any impulse the dream is pointing toward. If it calls you toward action in waking life, consider: is this impulse ethical? Does it lead toward wholeness or away from it?',
    step4_ritual: `Give the insight physical form: write the dialogue, make a drawing, or perform a small concrete act that honors what the dream revealed. This closes the loop between the unconscious and waking life.`,
    archetype_lens: archetype ? `Work with the ${archetype} figure — this appears to be the primary carrier of meaning in this dream.` : null
  }
}

module.exports = { analyzeDream }
