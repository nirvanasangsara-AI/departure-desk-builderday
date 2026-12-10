import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('public/parking-ocr',{recursive:true});
await Promise.all([
 ['node_modules/tesseract.js/dist/worker.min.js','worker.min.js'],
 ['node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt','worker.min.js.LICENSE.txt'],
 ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js','tesseract-core-lstm.wasm.js'],
 ['node_modules/tesseract.js-core/LICENSE','tesseract-license.txt'],
 ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz','eng.traineddata.gz'],
].map(([src,dst])=>copyFile(src,'public/parking-ocr/'+dst)));
