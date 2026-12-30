import test from 'node:test'
import assert from 'node:assert/strict'
import { parseMarked, untemplate, withTemplate, withoutOverride, addFilesToTemplate, swapWording } from './template-edit.js'
import { renderTemplate, getTemplate, mergeConfig, templateList } from './automations-shared.js'

const cfg = mergeConfig({})
const lead = { name: 'Amir Menahem', source: 'meta', campaignName: 'זרובבל 15 - v2', created_at: '2026-10-18T10:00:00Z', crm_data: { metaLeadId: '1' } }
const now = new Date('2026-10-18T14:00:00Z')
const marked = id => renderTemplate(getTemplate(cfg, id), lead, cfg, 'he', { keys: true, now })
const plainOf = id => renderTemplate(getTemplate(cfg, id), lead, cfg, 'he', { now })

test('a marked render reads the same as the plain one, with each value named', () => {
  const { plain, spans } = parseMarked(marked('welcome'))
  assert.equal(plain, plainOf('welcome'))
  assert.deepEqual(spans.map(s => s.key), ['name', 'property'])
  assert.equal(plain.slice(spans[0].start, spans[0].end), 'אמיר')
})

test('untemplate: values the user kept go back to placeholders, edits stay as typed', () => {
  const m = marked('welcome')
  // unchanged → the placeholders come back
  assert.equal(untemplate(plainOf('welcome'), m), 'היי {name}, ראינו שהשארתם פרטים על {property}, אנחנו מאפיק הנחל.\nמתי נוח לכם לדבר?')
  // the user rewrote the question and added a line; the name and the project stay placeholders
  const edited = 'היי אמיר, ראינו שהשארתם פרטים על זרובבל 15, אנחנו מאפיק הנחל.\nיש לכם 5 דקות לשיחה היום?\nמחכים לשמוע'
  assert.equal(untemplate(edited, m), 'היי {name}, ראינו שהשארתם פרטים על {property}, אנחנו מאפיק הנחל.\nיש לכם 5 דקות לשיחה היום?\nמחכים לשמוע')
  // a value the user changed is not a placeholder any more
  assert.match(untemplate(edited.replace('זרובבל 15', 'זרובבל 17'), m), /על זרובבל 17,/)
  // the prefix letter stays outside the placeholder: "ב{property}"
  assert.match(untemplate(plainOf('welcome_brochure'), marked('welcome_brochure')), /שהתעניינתם ב\{property\}\./)
})

test('untemplate: a text that was never rendered from a template is returned as is', () => {
  assert.equal(untemplate('סתם הודעה', 'סתם הודעה'), 'סתם הודעה')
})

test('withTemplate saves over the template; withoutOverride restores the built-in wording', () => {
  const tpl = templateList(cfg).find(t => t.id === 'welcome')
  const next = withTemplate(cfg, tpl, { he: 'היי {name}, נוסח חדש' })
  assert.equal(templateList(next).find(t => t.id === 'welcome').he, 'היי {name}, נוסח חדש')
  assert.equal(templateList(next).find(t => t.id === 'welcome').en, tpl.en)
  assert.equal(cfg.templates?.welcome, undefined)   // the input config is untouched
  assert.equal(templateList(withoutOverride(next, 'welcome')).find(t => t.id === 'welcome').he, tpl.he)
  const copy = withTemplate(cfg, tpl, { id: 'c_x', he_title: 'פתיחה – שלי' })
  assert.ok(templateList(copy).find(t => t.id === 'c_x' && !t.builtIn && t.he_title === 'פתיחה – שלי'))
  const undeleted = withTemplate({ ...cfg, deletedTemplates: ['welcome'] }, tpl, {})
  assert.ok(templateList(undeleted).find(t => t.id === 'welcome'))
})

test('a template keeps its picture through an edit, and an invalid one is dropped', () => {
  const IMG = 'https://x.supabase.co/storage/v1/object/public/property-media/templates/a.jpg'
  const c1 = withTemplate({}, { id: 'welcome', he: 'a', en: 'b', image: IMG }, { he: 'שונה' })
  assert.equal(c1.templates.welcome.image, IMG)
  assert.equal(withTemplate(c1, c1.templates.welcome, { id: 'welcome', image: '' }).templates.welcome.image, undefined)
  assert.equal(withTemplate({}, { id: 'x', he: 'a' }, { image: 'http://insecure/a.jpg' }).templates.x.image, undefined)
})

test('messageToTemplate: a chat message becomes a template for every lead', async () => {
  const { messageToTemplate, withTemplate } = await import('./template-edit.js')
  const lead = { name: 'רחל קפר', source: 'meta', campaign_name: 'זרובבל 15 - v2', crm_data: {} }
  assert.equal(messageToTemplate('היי רחל, יצא לך לעבור על הפרטים של זרובבל 15? ירון פה', lead), 'היי {name}, יצא לך לעבור על הפרטים של {property}? ירון פה')
  assert.equal(messageToTemplate('בלי שם', {}), 'בלי שם')
  const cfg = withTemplate({}, { cat: 'personal' }, { id: 'c_x', he: 'היי {name}', he_title: 'זרובבל 15 · היי', project: 'זרובבל 15' })
  assert.deepEqual(cfg.templates.c_x, { cat: 'personal', he: 'היי {name}', en: '', he_title: 'זרובבל 15 · היי', en_title: '', project: 'זרובבל 15' })
})

test('a template keeps its files (https only, up to 10, no duplicates)', async () => {
  const { withTemplate } = await import('./template-edit.js')
  const { templateFiles } = await import('./automations-shared.js')
  const f = (i) => ({ url: `https://x.supabase.co/storage/v1/object/public/property-media/templates/a${i}.pdf`, name: `a${i}.pdf`, type: 'application/pdf', size: 1000 })
  const next = withTemplate({}, { id: 'c_1', cat: 'personal', he: 'שלום' }, { files: [f(1), f(1), { url: 'javascript:alert(1)' }, { url: 'http://x/y.pdf' }, f(2)] })
  assert.deepEqual(next.templates.c_1.files.map(x => x.name), ['a1.pdf', 'a2.pdf'])
  assert.equal(templateFiles({ files: Array.from({ length: 34 }, (_, i) => f(i)) }).length, 30)
  assert.equal('files' in withTemplate({}, { id: 'c_2', he: 'x' }).templates.c_2, false)
})

test('template names from the project, the category or the message', async () => {
  const { autoTitle, titleIdeas, knownProjects } = await import('./template-edit.js')
  assert.equal(autoTitle('זרובבל 15', 'היי {name}, מצרפים את המחירון של {property}.'), 'זרובבל 15 · מצרפים את המחירון של זרובבל 15.')
  assert.equal(autoTitle('', 'היי {name}, מצרפים את המחירון'), 'מצרפים את המחירון')
  const ideas = titleIdeas({ project: 'זרובבל 15', cat: 'personal', text: 'היי {name}, מצרפים את המחירון', taken: ['אישי · זרובבל 15'] })
  assert.deepEqual(ideas, ['אישי · זרובבל 15 2', 'זרובבל 15 · מצרפים את המחירון', 'מצרפים את המחירון', 'זרובבל 15'])
  assert.deepEqual(titleIdeas({ text: '' }), [])
  const kp = knownProjects([{ project: 'זרובבל 15' }, { project: 'זרובבל 15 ' }, { project: 'כפר סבא 7' }], [{ source: 'meta', campaign_name: 'זרובבל 15 - v2', crm_data: { metaLeadId: 1 } }, { prop_title: 'דירה ברעננה' }])
  assert.deepEqual(kp.map(x => [x.name, x.templates, x.leads]), [['זרובבל 15', 2, 1], ['כפר סבא 7', 1, 0], ['דירה ברעננה', 0, 1]])
})

test('files from a chat are added to a template: after its own, no link twice, up to the limit', () => {
  const f = i => ({ url: `https://x.supabase.co/t/${i}.jpg`, name: `${i}.jpg`, type: 'image/jpeg', size: 10 })
  const tpl = { id: 'c_abc', cat: 'personal', he: 'היי {name}', en: '', he_title: 'זרובבל 15', en_title: '', files: [f(1)], image: 'https://x.supabase.co/t/cover.jpg' }
  const cfg = { templates: { c_abc: { ...tpl, id: undefined } }, rules: { a: 1 } }
  const r = addFilesToTemplate(cfg, tpl, [f(1), f(2), { url: 'https://x.supabase.co/t/cover.jpg', name: 'cover.jpg' }, f(3), f(3)])
  assert.equal(r.added, 2); assert.equal(r.skipped, 3); assert.equal(r.dropped, 0)
  assert.deepEqual(r.next.templates.c_abc.files.map(x => x.name), ['1.jpg', '2.jpg', '3.jpg'])
  assert.equal(r.next.templates.c_abc.he, 'היי {name}'); assert.deepEqual(r.next.rules, { a: 1 })
  const full = { ...tpl, files: Array.from({ length: 29 }, (_, i) => f(100 + i)) }
  const r2 = addFilesToTemplate({}, full, [f(1), f(2), f(3)])
  assert.equal(r2.added, 1); assert.equal(r2.dropped, 2); assert.equal(r2.next.templates.c_abc.files.length, 30)
})

test('savedWording: one lead\'s edited message → the template for everyone', async () => {
  const { savedWording, overwriteWording, undoOverwrite } = await import('./template-edit.js')
  const { renderTemplate, getTemplate, mergeConfig } = await import('./automations-shared.js')
  const lead = { name: 'יניב לוי', crm_data: { metaCampaign: 'הדר 4' }, metaCampaign: 'הדר 4' }
  const mark = (tpl, l = lead) => renderTemplate(tpl, l, undefined, 'he', { keys: true })
  const plain = (tpl, l = lead) => renderTemplate(tpl, l, undefined, 'he')
  const own = { id: 'x1', project: 'הדר 4', he: 'היי {name}, ראיתם את ההודעה על הדר 4?\nנשאר בית אחד.', en: 'Hi {name}' }
  // an edit keeps the name a variable; a project's own template keeps its project in words
  assert.equal(savedWording(own, 'he', plain(own).replace('נשאר בית אחד.', 'נשארו 2 בתים. נתאם סיור?'), mark(own), lead), 'היי {name}, ראיתם את ההודעה על הדר 4?\nנשארו 2 בתים. נתאם סיור?')
  // rewritten from scratch: the name typed by hand never goes to everyone
  assert.equal(savedWording(own, 'he', 'יניב, מתי נוח לדבר?', mark(own), lead), '{name}, מתי נוח לדבר?')
  assert.equal(savedWording(own, 'he', plain(own) + '\nשורה ליניב', mark(own), lead), own.he + '\nשורה ל{name}')
  assert.equal(savedWording(own, 'he', 'שלום יניבה', mark(own), lead).includes('{name}'), false)
  // someone in the template's own text who has the lead's first name stays in words
  const signed = { id: 'x2', he: 'היי {name}, נשמח לדבר.\nיניב מהמשרד', en: '' }
  assert.equal(savedWording(signed, 'he', plain(signed).replace('נשמח', 'נשמח מאוד'), mark(signed), lead), 'היי {name}, נשמח מאוד לדבר.\nיניב מהמשרד')
  // a lead with no name / no details: what their message didn't show stays in the template
  const opt = { id: 'x3', he: 'היי {name}, קיבלנו את הפנייה.[[ חיפשתם {needs}.]]\nנדבר היום?', en: '' }
  const bare = { name: '' }
  assert.equal(savedWording(opt, 'he', plain(opt, bare).replace('נדבר היום?', 'נדבר מחר?'), mark(opt, bare), bare), 'היי {name}, קיבלנו את הפנייה.[[ חיפשתם {needs}.]]\nנדבר מחר?')
  // a part that was shown and deleted on purpose stays deleted; one that was kept keeps its brackets
  const rich = { name: 'יניב לוי', rooms: '4 חדרים', area: 'כפר סבא' }
  const shown = plain(opt, rich); assert.match(shown, /חיפשתם/)
  assert.match(savedWording(opt, 'he', shown.replace('היום', 'מחר'), mark(opt, rich), rich), /\[\[ ?חיפשתם \{needs\}\.\]\]/)
  assert.doesNotMatch(savedWording(opt, 'he', shown.replace(/ חיפשתם[^\n]*/, ''), mark(opt, rich), rich), /needs/)

  // the overwrite touches one language and nothing else; undo brings the exact earlier entry (or the built-in) back
  const cfg = { templates: { x1: { cat: 'general', he: own.he, en: own.en, he_title: 'א', en_title: 'A', project: 'הדר 4', image: 'https://x.co/a.jpg' } }, rules: { a: 1 } }
  const { next, prev } = overwriteWording(cfg, getTemplate(mergeConfig(cfg), 'x1'), 'he', 'חדש {name}')
  assert.equal(next.templates.x1.he, 'חדש {name}'); assert.equal(next.templates.x1.en, 'Hi {name}'); assert.equal(next.templates.x1.image, 'https://x.co/a.jpg'); assert.equal(next.templates.x1.project, 'הדר 4')
  const back = undoOverwrite(next, 'x1', prev); assert.deepEqual([back.templates, back.rules], [cfg.templates, cfg.rules])
  const b = overwriteWording({ templates: {} }, getTemplate(mergeConfig({}), 'welcome'), 'he', 'אחר')
  assert.equal(b.prev, null); assert.equal(undoOverwrite(b.next, 'welcome', null).templates.welcome, undefined)
})

test('one phrase of a stored wording is replaced; the picture, files, price and the other language stay', () => {
  const t = { cat: 'welcome', project: 'P', he: 'המחיר 4,650,000 ₪.\nנוח שנתקשר היום?', en: 'The price.\nMay we call today?', image: 'https://x/y.jpg', files: [{ url: 'https://x/z.pdf' }] }
  const c0 = { rules: { a: 1 }, templates: { p1: t, p2: { he: 'היום או היום?' } } }
  const r = swapWording(c0, [{ id: 'p1', l: 'he', from: 'נוח שנתקשר היום?', to: 'מתי נוח לכם לדבר?' }, { id: 'p2', l: 'he', from: 'היום', to: 'x' },
    { id: 'p1', l: 'en', from: 'not there', to: 'x' }, { id: 'nope', l: 'he', from: 'a', to: 'b' }, { id: 'p1', l: 'image', from: 'https', to: 'x' }, { id: 'p1', l: 'he', from: 'המחיר', to: '' }])
  assert.deepEqual(r.cfg.templates.p1, { ...t, he: 'המחיר 4,650,000 ₪.\nמתי נוח לכם לדבר?' })
  assert.deepEqual([r.done, r.skipped], [['p1:he'], ['p2:he', 'p1:en', 'nope:he', 'p1:image', 'p1:he']])
  assert.deepEqual([r.before, r.cfg.rules, r.cfg.templates.p2, c0.templates.p1.he], [{ p1: { he: t.he } }, { a: 1 }, c0.templates.p2, t.he])
})
