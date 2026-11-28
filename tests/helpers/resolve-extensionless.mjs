// Import this before loading a pages/api/* file or a components/desktop/*.ts file in a test. Those files import
// modules without an extension, which Next resolves and plain Node does not, so a relative specifier that was not
// found is retried with ".js" and then with ".ts".
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !/^\.\.?\//.test(specifier)) throw error;
      try {
        return nextResolve(`${specifier}.js`, context);
      } catch (e2) {
        if (e2?.code !== "ERR_MODULE_NOT_FOUND") throw e2;
        return nextResolve(`${specifier}.ts`, context);
      }
    }
  },
});
