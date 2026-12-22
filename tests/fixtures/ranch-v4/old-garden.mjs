// The garden (field_cm18_01) as it was until 2026-12-23: raised treads and four stair bridges. Its remake is flat, so the game
// has neither any more. The captured evidence in this folder was taken on that model: the tests replay it on the metadata of
// its time, against today's contact code.
import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {CONTACT_HEIGHT_FIELDS,loadLogicalBridges} from '../../../src/championship/presentation/ranchContactHeight.js';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
export const metadataText=read('./physical-ground-tops.20261222.json'),bridgeText=read('./logical-stair-bridges.r1.json');
assert.equal(createHash('sha256').update(metadataText).digest('hex'),'cf7c5805a84088e56dbeef68da8d477ce84c84898f6b7745c7ca0c32b222ea5e');
export const supportFields=new Map(JSON.parse(metadataText).fields.map(field=>[field.fieldId,field]));
export const logicalBridges=await loadLogicalBridges(bridgeText,supportFields);
export const ground=JSON.parse(read('./old-garden-ground.json'));
export const contactFields=new Set([...CONTACT_HEIGHT_FIELDS,'field_cm18_01']);
