// Published site limit, checked against the actual output bytes before upload.
// https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
export const PAGES_SITE_BYTE_LIMIT=1_000_000_000;
export function assertPagesPayloadSize(files,limit=PAGES_SITE_BYTE_LIMIT){
 let bytes=0;
 for(const file of files){
  if(!Number.isSafeInteger(file.bytes)||file.bytes<0)throw Error('PUBLIC_PAGES_FILE_SIZE_INVALID: '+file.path);
  bytes+=file.bytes;
  if(!Number.isSafeInteger(bytes)||bytes>limit)throw Error('PUBLIC_PAGES_SITE_SIZE: '+bytes+' > '+limit);
 }
 return bytes;
}
/**
 * The rows that count toward the published site. The deploy builds with
 * --external-characters, so character art (CHARACTER_ASSET_PREFIX) lives on its
 * own host, which validate-character-asset-release.mjs sizes on its own. A plain
 * build (CI and browser jobs) still copies that art locally for its tests; it is
 * left out of this count so the gate measures the site that is actually deployed.
 */
export function deployedPagesRows(rows,{external=false,characterPrefix}={}){
 if(external||!characterPrefix)return rows;
 return rows.filter(row=>!row.path.startsWith(characterPrefix));
}
/**
 * PL-007 (pre-launch audit 2026-12-08): the size of the whole build folder as it
 * stands. A plain build also copies the character art (about 590 MB) for local
 * and CI tests, which puts it over the Pages limit; only a build made with
 * --external-characters is the one that is deployed. Over the limit without that
 * flag is an error, with the fix in the message. `testOnly` (a CI test job, or
 * --local-test for a build that is never deployed) turns it into a warning.
 */
export function playtestBuildSize(rows,{external=false,testOnly=false,limit=PAGES_SITE_BYTE_LIMIT}={}){
 let bytes=0;
 for(const row of rows){
  if(!Number.isSafeInteger(row.bytes)||row.bytes<0)throw Error('PUBLIC_PAGES_FILE_SIZE_INVALID: '+row.path);
  bytes+=row.bytes;
 }
 const over=bytes>limit,mb=n=>(n/1e6).toFixed(1)+' MB';
 if(!over)return {bytes,limit,deployable:true,warning:null};
 if(external)throw Error('PUBLIC_PAGES_SITE_SIZE: '+bytes+' > '+limit);
 const message='PAGES_SITE_OVER_LIMIT_WITHOUT_EXTERNAL_CHARACTERS: this build is '+mb(bytes)+', over the '+mb(limit)
  +' GitHub Pages limit, because it carries the character art. Deploy only a build made and checked with --external-characters'
  +' (npm run build:playtest -- --external-characters, then npm run validate:playtest -- --external-characters).'
  +' Pass --local-test to check a build that is never deployed.';
 if(!testOnly)throw Error(message);
 return {bytes,limit,deployable:false,warning:message};
}
