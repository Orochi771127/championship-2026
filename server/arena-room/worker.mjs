// Room server for online 3v3 (ONLINE_ARENA_3V3_20261217): the Cloudflare entry. The code is in roomObject.mjs.
import { DurableObject } from "cloudflare:workers";
import { arenaEntry, arenaRoomClass } from "./roomObject.mjs";

export class ArenaRoom extends arenaRoomClass(DurableObject) {}
export default arenaEntry;
