# css.defineVars

<p className="text-xl">How to define variables for use in styles and themes.</p>

:::warning

Variables must be defined as named exports in files with a `*.css.js` (or `*.css.ts`) extension. This limitation is currently imposed due to constraints on how styles are compiled on web.

:::

## Overview

This API creates style variables that can be imported and used within `css.create()` and `css.createTheme()` calls anywhere within a codebase. There is also support for using multiple variables in string values.


```js title="vars.css.js"
import { css } from 'react-strict-dom';

export const colors = css.defineVars({
  accent: 'blue',
  background: 'white',
  line: 'gray',
  textPrimary: 'black',
  textSecondary: '#333',
});
```

## API

### Named variables

The `defineVars` function accepts an object of named variables. These variables can be referenced elsewhere by their key name. The value of a variable must be a valid style value (i.e., number, string, object value, or `null`.)

```js title="vars.css.js"
export const colors = css.defineVars({
  textPrimary: 'black',
  textSecondary: '#333',
});
```

```js title="component.js"
import { colors } from './vars.css.js';

const styles = css.create({
  text: {
    color: colors.textPrimary
  },
});
```

### Fixed names

Variables are given a unique name by default, so that variables from different files can't conflict. If a key starts with `--`, it is used as the name of the variable instead. This allows the variable to be referenced by name, without importing it.

```js title="vars.css.js"
export const colors = css.defineVars({
  '--text-primary': 'black',
});
```

```js title="component.js"
const styles = css.create({
  text: {
    color: 'var(--text-primary)'
  },
});
```

The variable can also be referenced as `colors['--text-primary']`, and overridden with `css.createTheme()`. The file that defines the variable must still be imported somewhere in the app. Fixed names are global, so avoid using the same name in more than one `defineVars` call.
