// Publish a runtime view of a checked species catalog, not its source labels.
export const LEGACY_SPECIES_CATALOG='src/data/championship/catalogs/creature-species.r1.json';
export function projectPublicSpeciesCatalog(catalog,assetKeys=null){
  const {sourceEvidence,nameEvidence,rom,table,readSite,countSite,note,...publicCatalog}=catalog;
  if(!Array.isArray(publicCatalog.records))throw Error('PUBLIC_SPECIES_CATALOG_RECORDS');
  const seen=new Set();
  publicCatalog.records=publicCatalog.records.map(({identifier,lookupKey,recordIndex,...gameplay})=>{
    if(!Number.isSafeInteger(recordIndex)||recordIndex<0||seen.has(recordIndex))
      throw Error('PUBLIC_SPECIES_CATALOG_RECORD_ID');
    seen.add(recordIndex);
    // The public display name comes from the original-product locales. Older
    // fallback callers still receive a stable string instead of a donor name.
    return {recordIndex,...gameplay,identifier:'species-'+String(recordIndex).padStart(3,'0'),...(assetKeys&&typeof lookupKey==='string'?{lookupKey:assetKeys[lookupKey.toLowerCase()]}:{})};
  });
  const recordCount=table?.recordCount;
  if(recordCount!==publicCatalog.records.length)throw Error('PUBLIC_SPECIES_TABLE_COUNT');
  return {...publicCatalog,table:{recordCount}};
}
