import test from 'node:test'
import assert from 'node:assert/strict'
import { scopeCss } from './scope-css.js'
test('a stylesheet under one class', () => {
  assert.equal(scopeCss(':root{--a:1}body{margin:0}.b,.c>a:hover{x:y}', '.sx'), '.sx{--a:1}.sx{margin:0}.sx .b,.sx .c>a:hover{x:y}')
  assert.equal(scopeCss('*{a:b}html{c:d}[dir=rtl] .ar{e:f}[dir] .ask p{g:h}', '.sx'), '.sx *{a:b}[dir=rtl] .sx .ar{e:f}[dir] .sx .ask p{g:h}')
  assert.equal(scopeCss('*{box-sizing:border-box}html{scroll-behavior:auto}', '.sx'), '.sx *{box-sizing:border-box}')
})
test('media queries are scoped inside, keyframes stay, commas inside :is() and data urls stay whole', () => {
  assert.equal(scopeCss('@media(max-width:9px){.a{b:c}html{x:y}}@keyframes k{from{a:b}to{c:d}}', '.sx'), '@media(max-width:9px){.sx .a{b:c}}@keyframes k{from{a:b}to{c:d}}')
  assert.equal(scopeCss('.a:is(.b,.c){background:url("data:x{y}")}', '.sx'), '.sx .a:is(.b,.c){background:url("data:x{y}")}')
})
