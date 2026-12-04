// Workout plans use arrays of tuples in the app. Firestore cannot store an
// array directly inside another array, so only that field travels as JSON.
// Keep the rest of the document compatible with existing cloud backups.
const packedKey = "trainingPlansJson";

export function packPersonal(payload) {
 if(!Object.hasOwn(payload,"trainingPlans"))return payload;
 const {trainingPlans,...other}=payload;
 return {...other,[packedKey]:JSON.stringify(trainingPlans)};
}

export function unpackPersonal(payload) {
 if(!payload||!Object.hasOwn(payload,packedKey))return payload;
 const {[packedKey]:packed,...other}=payload;
 if(typeof packed!=="string")throw new Error("Invalid cloud workout plan.");
 const trainingPlans=JSON.parse(packed);
 if(!trainingPlans||typeof trainingPlans!=="object"||Array.isArray(trainingPlans))
  throw new Error("Invalid cloud workout plan.");
 return {...other,trainingPlans};
}
