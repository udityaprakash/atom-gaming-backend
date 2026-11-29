/**
 * Async handler utility to wrap Express async routes and avoid repetitive try/catch blocks
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
