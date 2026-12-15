// Run the existing read-only display calculation outside the event loop.
import { restrictionSites } from "./core.mjs";
self.onmessage = event => {
  const {sequence,topology} = event.data;
  try { self.postMessage({results:restrictionSites({sequence,topology})}); }
  catch { self.postMessage({error:true}); }
};
