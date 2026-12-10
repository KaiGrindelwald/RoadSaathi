import {writeFile} from 'node:fs/promises';
import {samples} from '../lib/signs.mjs';
await writeFile('public/bundled-samples.js',`// Bundled example text, not OCR results.\nexport const bundledSamples=${JSON.stringify(samples)};\n`);
