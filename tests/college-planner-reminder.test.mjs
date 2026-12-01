import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReminderPreview} from '../lib/college-planner-reminder.mjs';
for(const daysBefore of [14,7,3,1]) test('preview interval '+daysBefore,()=>{const r=buildReminderPreview({collegeName:'Example College',deadline:'2027-01-15',daysBefore});assert.match(r.subject,/^\[TEST PREVIEW\]/);assert.ok(r.text.includes('NOT SENT'));assert.ok(r.html.includes('Example College'));assert.ok(r.html.includes('2027-01-15'));});
test('escapes untrusted college names',()=>{const r=buildReminderPreview({collegeName:'<script>alert(1)</script>',deadline:'2027-01-15',daysBefore:7});assert.ok(!r.html.includes('<script>'));assert.ok(r.html.includes('&lt;script&gt;'));});
test('rejects unsupported interval',()=>assert.throws(()=>buildReminderPreview({collegeName:'Example',deadline:'2027-01-15',daysBefore:2})));
test('rejects malformed deadline',()=>assert.throws(()=>buildReminderPreview({collegeName:'Example',deadline:'tomorrow',daysBefore:7})));
