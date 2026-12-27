'use strict';

/** Express 4 does not catch rejected promises from async handlers.
 *  `wrap(fn)` adapts any (req,res)=>Promise handler to the error
 *  middleware. Synchronous throws inside fn are also captured. */
function wrap(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { wrap };
