import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten';
import variant from '@jitl/quickjs-singlefile-browser-release-sync';

let engine;
export async function judge(code, exercise, cases) {
  if (typeof code !== 'string' || code.length > 50000) throw new Error('Code limit is 50,000 characters.');
  if (!/^[a-zA-Z_$][\w$]*$/.test(exercise.fn)) throw new Error('Invalid entry point.');
  engine ??= newQuickJSWASMModuleFromVariant(variant);
  const quickjs = await engine;
  const runtime = quickjs.newRuntime();
  const deadline = Date.now() + 1000;
  runtime.setMemoryLimit(16 * 1024 * 1024);
  runtime.setMaxStackSize(256 * 1024);
  runtime.setInterruptHandler(() => Date.now() >= deadline);
  try {
    return cases.map(([args, expected]) => {
      const vm = runtime.newContext();
      try {
        const execute = vm.unwrapResult(vm.evalCode(`(() => {
          const stringify = JSON.stringify;
          const isArray = Array.isArray;
          const equal = (a, b) => {
            if (!isArray(b)) return a === b;
            if (!isArray(a) || a.length !== b.length) return false;
            for (let i = 0; i < b.length; i++) if (!equal(a[i], b[i])) return false;
            return true;
          };
          return (fn) => {
            const args = ${JSON.stringify(args)};
            const expected = ${JSON.stringify(expected)};
            const before = ${JSON.stringify(JSON.stringify(args))};
            const actual = fn(...args);
            const mutated = stringify(args) !== before;
            const identity = ${!!exercise.sameArray} ? actual === args[0] :
              ${!!exercise.newArray} ? actual !== args[0] : true;
            const pass = equal(actual, expected) && identity && (!${!!exercise.noMutation} || !mutated);
            return stringify([pass, stringify(actual) ?? String(actual), mutated, identity]);
          };
        })()`));
        try {
          const fn = vm.unwrapResult(vm.evalCode(`(() => {\n${code}\n;return ${exercise.fn};\n})()`));
          try {
            const response = vm.unwrapResult(vm.callFunction(execute, vm.undefined, fn));
            try {
              const [pass, actual, mutated, identity] = JSON.parse(vm.getString(response));
              return { pass, args, expected, actual: actual.slice(0, 500),
                detail: !identity ? 'Wrong array identity' : exercise.noMutation && mutated ? 'Input was modified' : '' };
            } finally { response.dispose(); }
          } finally { fn.dispose(); }
        } finally { execute.dispose(); }
      } catch (error) {
        const detail = Date.now() >= deadline ? 'Time limit exceeded' : String(error.message || error).slice(0, 250);
        return { pass: false, args, expected, detail };
      } finally { vm.dispose(); }
    });
  } finally { runtime.dispose(); }
}
