// World map trip server (WORLD_ONLINE_20261218): the Cloudflare entry. The code is in tripObject.mjs and tripRoom.mjs.
import { DurableObject } from 'cloudflare:workers';
import expansions from '../../src/data/championship/catalogs/hunt-art-expansions-20261023.json';
import { lobbyClass, tripClass, tripEntry } from './tripObject.mjs';
import { partnerOk, tripMaker } from './tripWorld.mjs';

export class WorldTrip extends tripClass(DurableObject, { makeTrip: tripMaker(expansions), partnerOk }) {}
export class WorldLobby extends lobbyClass(DurableObject) {}
export default tripEntry;
