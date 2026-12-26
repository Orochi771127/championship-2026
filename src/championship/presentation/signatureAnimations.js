// Which partners have drawings of their own for their special move, and where they are. One small file each, apart from the
// partner's other motions, so only a battle it fights in fetches them.
import table from '../../data/championship/signature-animations.v1.json' with {type: 'json'};

const files = new Map(table.characters.map(row => [row.speciesId, row]));
export const signatureAnimationOf = speciesId => files.get(speciesId?.replace(/^championship:creature:/, '')) ?? null;
