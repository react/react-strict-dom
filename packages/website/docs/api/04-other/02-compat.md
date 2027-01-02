# compat

<p className="text-xl">Unstable components for mixing React Native with React Strict DOM elements.</p>

:::warning

This is an experimental and unstable API intended to aid with incremental adoption in apps that cannot avoid nesting React Native element trees within React Strict DOM trees.

:::

## API

### native

A component that translates React Strict DOM props into React Native props, which can then be passed to a custom React Native element. A type annotation must be provided for `nativeProps`, which should match the props type of the React Native component being rendered.

Example:

```jsx
import { compat } from 'react-strict-dom';
import { Text } from 'react-native';

export component Foo(...props: FooProps) {
  return (
    <compat.native
      {...props}
      aria-label="label"
      as="span"
    >
      {(nativeProps: React.PropsOf<Text>)) => (
        <Text {...nativeProps} />
      )}
    </compat.native>
  )
}
```

#### Props

* `...reactStrictDOMProps`
  * Any props accepted by `html.*` elements.
* `children: (nativeProps) => React.Node`
  * Must be a function, which receives the computed `nativeProps` as the only argument and returns a React Native element. Elements can share the same `nativeProps.style`, so it must not be changed. Use a new object instead, e.g., `{ ...nativeProps.style, opacity: 0 }`.
* `as: 'div' | 'img' | 'input' | 'span' | 'textarea'`
  * Tells the component which base HTML element type to use when translating the props for native. For example, if rendering to a multiline `TextInput`, use `textarea`. Defaults to `div`.

* `styleProps: { [string]: Style }`
  * Additional styles to resolve. Each one is added to `nativeProps` using the same name. See [Styling other props](#styling-other-props).

#### Styling SVG elements

SVG properties such as `fill` and `stroke` can be set using `css.create`. The [`react-native-svg`](https://github.com/software-mansion/react-native-svg) library reads these properties from `style`, so its elements don't need any other props to be styled. The value `currentColor` is the text color of the element, which can be inherited.

```jsx
import { compat, css } from 'react-strict-dom';
import { Path as NativePath } from 'react-native-svg';

export component Path(...props: PathProps) {
  const { d, ...rest } = props;
  return (
    <compat.native {...rest}>
      {(nativeProps: React.PropsOf<NativePath>) => (
        <NativePath {...nativeProps} d={d} />
      )}
    </compat.native>
  );
}

const styles = css.create({
  mark: { fill: tokens.brandColor, stroke: 'currentColor' }
});

<Path d="M0 0h24v24H0z" style={styles.mark} />
```

#### Styling other props

Use `styleProps` if a React Native component has other props that are styles. For example, the `contentContainerStyle` prop of `ScrollView`.

```jsx
export component ScrollView(...props: ScrollViewProps) {
  const { children, contentContainerStyle, ...rest } = props;
  return (
    <compat.native {...rest} styleProps={{ contentContainerStyle }}>
      {(nativeProps: React.PropsOf<NativeScrollView>) => (
        <NativeScrollView {...nativeProps}>{children}</NativeScrollView>
      )}
    </compat.native>
  );
}
```

It can also be used for props that need a value from a style. The name can be anything that isn't already used by `nativeProps`.

```jsx
const styles = css.create({
  icon: { color: 'inherit', width: tokens.iconSize }
});

<compat.native style={style} styleProps={{ icon: styles.icon }}>
  {({ icon, ...nativeProps }: IconProps) => (
    <Icon {...nativeProps} color={icon.color} size={icon.width} />
  )}
</compat.native>
```

* Each style is resolved as if it belonged to a child of the element. It uses the themes and inherited text styles of the element, unless `as` is `img`, `input`, or `textarea`, in which case it uses those of the element's ancestors.
* Inherited text styles are only included if the value is `inherit`.
* The `contentContainerStyle` name is special. Its themes, text styles, and `display` are provided to the children of the element, because that is where they are rendered.
* Interactive states (e.g., `:hover`) use their default value, and transitions are ignored.
