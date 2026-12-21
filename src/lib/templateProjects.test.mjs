import test from 'node:test'
import assert from 'node:assert/strict'
import { projectGroups, projectSections, openingView, projectView, viewProject, templateMatches } from './templateProjects.js'

const cats = [{ id: 'welcome', he: 'פתיחה', en: 'Opening' }, { id: 'general', he: 'כללי', en: 'General' }]
const items = [
  { id: 'a', cat: 'general', project: 'חבצלת השרון גוש 605', text: 'פרטים' },
  { id: 'b', cat: 'welcome', project: 'חבצלת השרון  גוש 605', text: 'היי' },
  { id: 'c', cat: 'general', project: 'גולדה מאיר 5', text: 'מחיר' },
  { id: 'd', cat: 'general', project: 'גולדה מאיר 5', text: 'ביקור' },
  { id: 'e', cat: 'general', project: 'גולדה מאיר 5', text: 'חניה' },
  { id: 'f', cat: 'welcome', project: '', text: 'כללי' },
]

test('projects with templates, the lead\'s own first, then the fullest', () => {
  assert.deepEqual(projectGroups(items, '').map(g => [g.name, g.n]), [['גולדה מאיר 5', 3], ['חבצלת השרון גוש 605', 2]])
  const mine = projectGroups(items, 'חבצלת השרון גוש 605')
  assert.equal(mine[0].name, 'חבצלת השרון גוש 605'); assert.equal(mine[0].mine, true); assert.equal(mine[1].mine, false)
  assert.deepEqual(projectGroups([], 'x'), [])
})

test('a project\'s templates by category, in the pipeline\'s order', () => {
  const s = projectSections(items, 'חבצלת השרון גוש 605', cats)
  assert.deepEqual(s.map(x => [x.cat, x.items.map(i => i.id)]), [['welcome', ['b']], ['general', ['a']]])
  assert.equal(s[0].label, 'פתיחה')
  assert.equal(projectSections(items, 'אין כזה', cats).length, 0)
})

test('the window opens on the lead\'s project, else the stage, else all', () => {
  assert.equal(openingView({ groups: projectGroups(items, 'גולדה מאיר 5'), stageCat: 'welcome', hasStage: true }), 'p:גולדה מאיר 5')
  assert.equal(openingView({ groups: projectGroups(items, ''), stageCat: 'welcome', hasStage: true }), 'welcome')
  assert.equal(openingView({ groups: [], hasStage: false }), 'all')
  assert.equal(viewProject(projectView('גולדה מאיר 5')), 'גולדה מאיר 5'); assert.equal(viewProject('welcome'), '')
})

test('search finds a template by its project\'s name', () => {
  assert.equal(templateMatches(items[0], 'חבצלת'), true)
  assert.equal(templateMatches(items[5], 'חבצלת'), false)
})
