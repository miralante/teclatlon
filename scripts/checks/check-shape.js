#!/usr/bin/env node
// scripts/checks/check-shape.js — the app declares its shape, and its files match that shape.
//
// Canonical source: apptonomia/scripts/suite/check-shape.js. sync-whole-files.js copies it to
// scripts/checks/check-shape.js of every app, so each app checks itself in its own lint.
//
// The shape is the app's kind of product, from doc/en/crear-app.md §2.1. It is declared in
// app.config.json as "shape". This check fails when it is missing or not one of the five shapes,
// and when a file the shape needs is missing:
//   multi-activity   a tools/ folder with at least one activity (tools/<slug>/index.html)
//   deck-driven      decks/manifest.json and the study screen, tools/study/index.html
//   single-purpose   index.html
//   shared-state     index.html
//   single-page      index.html
//
// Node only, no dependencies. Exit code 1 when a check fails.

'use strict';

const fs = require('fs');
const path = require('path');

const APP = path.resolve(__dirname, '..', '..');
const SHAPES = ['multi-activity', 'single-purpose', 'shared-state', 'deck-driven', 'single-page'];

const exists = (rel) => fs.existsSync(path.join(APP, rel));

function activitiesIn(rel) {
  const dir = path.join(APP, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'index.html')))
    .map((entry) => entry.name);
}

function main() {
  const problems = [];
  let config;
  try {
    config = JSON.parse(fs.readFileSync(path.join(APP, 'app.config.json'), 'utf8'));
  } catch (error) {
    problems.push('app.config.json is missing or does not parse');
  }

  const shape = config && config.shape;
  if (config && shape === undefined) {
    problems.push('app.config.json declares no "shape" (one of: ' + SHAPES.join(', ') + ')');
  } else if (shape !== undefined && !SHAPES.includes(shape)) {
    problems.push('"shape" is "' + shape + '": it must be one of ' + SHAPES.join(', '));
  } else if (shape === 'multi-activity') {
    if (activitiesIn('tools').length === 0) problems.push('a multi-activity app has no activity (tools/<slug>/index.html)');
  } else if (shape === 'deck-driven') {
    if (!exists(path.join('decks', 'manifest.json'))) problems.push('a deck-driven app has no decks/manifest.json');
    if (!exists(path.join('tools', 'study', 'index.html'))) problems.push('a deck-driven app has no study screen (tools/study/index.html)');
  } else if (shape && !exists('index.html')) {
    problems.push('the app has no index.html');
  }

  if (problems.length) {
    for (const problem of problems) console.log('✗ ' + problem);
    process.exitCode = 1;
  } else {
    console.log('OK (shape: ' + shape + ')');
  }
}

main();
