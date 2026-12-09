import { test } from 'node:test'
import assert from 'node:assert/strict'
import { templateImage, templateImages } from './automations-shared.js'
import { withTemplate } from './template-edit.js'

const Z = 'https://x.supabase.co/storage/v1/object/public/property-media/templates/zerubavel.jpg'
const H = 'https://www.afikhanahal.co.il/img/wa/kurkoos-mini-neighborhood.jpg'
const lead = p => ({ name: 'אמיר', crm_data: { projectName: p } })

test('a template picture per project: the lead\'s project picks it, never another project\'s', () => {
  const tpl = { id: 'int_direction', he: 'היי {name}, יש כיוון עם {property}?', image: Z, imageProject: 'זרובבל 15', images: { 'הנרייטה סאלד 22-24': H } }
  assert.equal(templateImage(tpl, lead('הנרייטה סאלד 22-24')), H)
  assert.equal(templateImage(tpl, lead('זרובבל 15')), Z)
  assert.equal(templateImage(tpl, lead('בן גוריון 17')), '')          // another project: no picture rather than Zerubavel's
  assert.equal(templateImage(tpl, {}), '')                          // no project known
  assert.equal(templateImage(tpl), Z)                               // no lead (library, editor): its own picture
  // a template whose picture belongs to nobody in particular still goes to everyone (the old behaviour)
  assert.equal(templateImage({ image: Z }, lead('בן גוריון 17')), Z)
  assert.equal(templateImage({ image: Z, images: { 'הנרייטה סאלד 22-24': H } }, lead('הנרייטה סאלד 22-24')), H)
  // spacing doesn't matter; junk is dropped
  assert.equal(templateImage(tpl, lead('הנרייטה  סאלד 22-24 ')), H)
  assert.deepEqual(templateImages({ images: { ' a ': 'http://x', b: H, '': H } }), { b: H })
})

test('withTemplate keeps the pictures per project and the owner of the main one', () => {
  const cfg = { templates: {} }
  const tpl = { id: 'int_direction', cat: 'interested', he: 'x', image: Z }
  const next = withTemplate(cfg, tpl, { images: { 'הנרייטה סאלד 22-24': H, bad: 'ftp://x' }, imageProject: 'זרובבל 15' })
  assert.deepEqual(next.templates.int_direction.images, { 'הנרייטה סאלד 22-24': H })
  assert.equal(next.templates.int_direction.imageProject, 'זרובבל 15')
  // an edit that doesn't touch them keeps them
  const again = withTemplate(next, { id: 'int_direction', ...next.templates.int_direction }, { he: 'y' })
  assert.deepEqual(again.templates.int_direction.images, { 'הנרייטה סאלד 22-24': H })
  assert.equal(again.templates.int_direction.imageProject, 'זרובבל 15')
  // no main picture → no owner kept
  assert.equal(withTemplate(cfg, { id: 't' }, { imageProject: 'זרובבל 15' }).templates.t.imageProject, undefined)
})
