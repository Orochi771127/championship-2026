import {isOriginalRuntimeLocation} from '../../originalRuntimeLocation.js';

// Exact existing assets reviewed visually on 2026-10-23. Functional QA remains
// with the Owner; source manifest qaApproved values remain unchanged.
// HM08 grew to 2880 on 2026-11-26 (r2: original east/south canyon on the authoring masters, re-baked day and night).
// HM10/11/13/14 grew to 2880 on 2026-11-25 (c2: untrimmed candidate geometry; HM14 rebuilt with core-style extension cliffs).
// HM10/13 c3 (2026-11-26): the extension areas carry the maps' own props, which block their tiles.
// HM16/17/18 (2026-11-26): the extension areas carry copies of each map's own landmarks, which block their tiles.
// HM14 c4 (2026-11-26): the extension plateaus carry the original area's own boulders along their rims.
// HM14 c4 (2026-11-26): the extension plateaus are rounded mesas built in Blender and carry the original area's own boulders.
// HM14-HM18 (2026-11-26): same models with the vertex data nothing reads dropped (unused UV sets, COLOR_1, float colours as bytes).
// HM02-HM06 (2026-11-26): same geometry, Draco-compressed at file level (folders v*d); 14.8 MB -> 5.2 MB of GLB.
export const MAPS=Object.freeze({
  "hm01": {
    "directory": "assets/production/hunt/hm01-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "c6397409c247d71628fad19b4e69b0da571020ce65d203d48841a6db95335a0f",
      "bytes": 1697
    },
    "fields": [
      "field_hm01_01",
      "field_hm01_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm08": {
    "directory": "assets/production/hunt/hm08-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "bf79db6f02ead0c1cf8b7a566119688c8b08ba9f4fc88535fbb37a3afe66dd82",
      "bytes": 1738
    },
    "fields": [
      "field_hm08_01",
      "field_hm08_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm02": {
    "directory": "assets/production/hunt/hm02-three-v6-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "3809ce37cadb81138fad181f013d85af4d3cf5d768c90533786e1906aa8bf4f4",
      "bytes": 1485
    },
    "fields": [
      "field_hm02_01",
      "field_hm02_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm03": {
    "directory": "assets/production/hunt/hm03-three-v7-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "762fa457c789289ef1143cc6d53fd0c406dca4c3676965e5e9a3e67267be7f5c",
      "bytes": 1514
    },
    "fields": [
      "field_hm03_01",
      "field_hm03_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm04": {
    "directory": "assets/production/hunt/hm04-three-v5d-20261126/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "08d5256e8add8cc81ad4fd67de11743f505afeb14fc27d99f5ef5a6141235da7",
      "bytes": 728
    },
    "fields": [
      "field_hm04_01",
      "field_hm04_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm05": {
    "directory": "assets/production/hunt/hm05-three-v8-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "38c7353e4fbc60ad4027747aa3b7953f261c8ca046ee59c7fc3be72f443fe04d",
      "bytes": 1458
    },
    "fields": [
      "field_hm05_01",
      "field_hm05_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm06": {
    "directory": "assets/production/hunt/hm06-three-v5-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "3ce68f3ff17b67a27818bf3a5230c44f3e60b8db8033dc59e47aa85b330c861f",
      "bytes": 1688
    },
    "fields": [
      "field_hm06_01",
      "field_hm06_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm09": {
    "directory": "assets/production/hunt/hm09-three-v8-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "361f16c72cb6672c8e83853e222b1a26a85f3785d7a8a3e0ce1e794ea2a33b28",
      "bytes": 1482
    },
    "fields": [
      "field_hm09_01"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm16": {
    "directory": "assets/production/hunt/hm16-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "bf7bddc25ba293e37cc613d09f63d4155adb76b49b3c31257817a32c7b420562",
      "bytes": 1592
    },
    "fields": [
      "field_hm16_01",
      "field_hm16_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm18": {
    "directory": "assets/production/hunt/hm18-three-v6-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "2f7d274d9157049befc34a9674896ca649587a149d31bf28477627eb351bd180",
      "bytes": 1738
    },
    "fields": [
      "field_hm18_01",
      "field_hm18_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm15": {
    "directory": "assets/production/hunt/hm15-three-v8-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "b7da018e0efea88d9d0b76059676e66d89b9d8f2e42176c7ac3b78641ba9d761",
      "bytes": 1956
    },
    "fields": [
      "field_hm15_01",
      "field_hm15_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm17": {
    "directory": "assets/production/hunt/hm17-three-v7-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "9253c2dc859d07c03bec112af157bf4a9fbf548b634daec2cb22294bfe62def3",
      "bytes": 1818
    },
    "fields": [
      "field_hm17_01",
      "field_hm17_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm10": {
    "directory": "assets/production/hunt/hm10-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "d71edf2a1ace7ba526b9eaf06a523da2298a8a8ad4a93f553346d9022f5a4c27",
      "bytes": 2051
    },
    "fields": [
      "field_hm10_01"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm11": {
    "directory": "assets/production/hunt/hm11-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "63826e7b1cff618a9b4c99cbba2eecbba46c225d324767cec664b61ea99b6ecc",
      "bytes": 1329
    },
    "fields": [
      "field_hm11_01"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm13": {
    "directory": "assets/production/hunt/hm13-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "cb7d813633432aae50d32d777c463208b3d564d75b9f79c507ba8a4309e7bbb0",
      "bytes": 1490
    },
    "fields": [
      "field_hm13_01",
      "field_hm13_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  },
  "hm14": {
    "directory": "assets/production/hunt/hm14-three-v9-20261223/",
    "manifest": {
      "file": "manifest.json",
      "sha256": "ef217c140927b33713ef12d21168bf0bc8664c6fc9909c050e27e0d8444e926c",
      "bytes": 1745
    },
    "fields": [
      "field_hm14_01",
      "field_hm14_02"
    ],
    "worldSize": 2880,
    "appearanceApproved": true
  }
});

export function huntThreeProductionRequest(location=globalThis.location,fieldId=null){
  if(!isOriginalRuntimeLocation(location))return null;
  const entry=Object.entries(MAPS).find(([,map])=>map.fields.includes(fieldId));
  return entry?{key:entry[0],...entry[1]}:null;
}
