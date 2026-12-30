/** Slow on purpose, to give the worker something to do. This app counts 1, 1, 2, 3, 5… */
module.exports = function fib(index) {
  if (index < 2) return 1;
  return fib(index - 1) + fib(index - 2);
};
