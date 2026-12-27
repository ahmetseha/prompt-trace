import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewPrompt, quality, fillFields, languageOf } from '../src/lib/analysis/coach';

test('Turkish bug report preserves source and offers editable reproduction fields',()=>{
  const text = 'Giriş ekranındaki hatayı düzelt';
  const review = reviewPrompt(text);
  assert.equal(languageOf(text),'tr');
  assert.ok(review.improvedVersion?.startsWith(text));
  assert.match(review.improvedVersion!,/Beklenen: {{beklenen sonuç}}/);
  assert.equal(review.scores.optimization.score,quality(text));
  assert.doesNotMatch(reviewPrompt('Sadece hatayı düzelt').improvedVersion!, /Kısıt:/);
});

test('English drafts preserve the original and avoid duplicate constraints',()=>{
  const text = 'Fix the login bug without changing the API';
  const draft = reviewPrompt(text).improvedVersion!;
  assert.ok(draft.startsWith(text));
  assert.match(draft,/Expected:/);
  assert.doesNotMatch(draft,/Constraints:/);
  assert.equal(quality(''),0);
});

test('fill repeated fields literally and leave unknown fields intact',()=>{
  assert.equal(fillFields('open [file_path] [link]', {'[file_path]':'test.ts'}), 'open test.ts [link]');
  assert.equal(fillFields('{{name}} [FILE_PATH] {{name}} [N]',{'{{name}}':'$&','[FILE_PATH]':'foo.ts'}),'$& foo.ts $& [N]');
});
