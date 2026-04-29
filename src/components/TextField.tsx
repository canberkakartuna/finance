import { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  type TextStyle,
  type ViewStyle,
  type StyleProp,
  type TextInputProps,
} from 'react-native';
import { T, fontFamily } from '@theme/tokens';

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        fontFamily: fontFamily.sansSemibold,
        fontSize: 11,
        letterSpacing: 0.6,
        textTransform: 'uppercase',
        color: T.ink70,
        marginBottom: 6,
      }}
    >
      {children}
    </Text>
  );
}

export type TextFieldProps = {
  value: string;
  onChangeText?: (next: string) => void;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  placeholder?: string;
  // Pass-through TextInput props for the inner input.
  inputProps?: Omit<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'style'>;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  editable?: boolean;
};

export function TextField({
  value,
  onChangeText,
  prefix,
  suffix,
  placeholder,
  inputProps,
  style,
  inputStyle,
  editable = true,
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: T.card,
          borderWidth: 1,
          borderColor: focused ? T.ink : T.border,
          paddingHorizontal: 14,
          paddingVertical: 12,
        },
        style,
      ]}
    >
      {typeof prefix === 'string' ? (
        <Text style={{ fontFamily: fontFamily.mono, fontSize: 15, color: T.ink70 }}>{prefix}</Text>
      ) : (
        prefix
      )}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={T.ink30}
        editable={editable}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          {
            flex: 1,
            fontFamily: fontFamily.mono,
            fontSize: 15,
            color: T.ink,
            fontWeight: '500',
            padding: 0,
          },
          inputStyle,
        ]}
        {...inputProps}
      />
      {typeof suffix === 'string' ? (
        <Text style={{ fontFamily: fontFamily.sans, fontSize: 12, color: T.ink50 }}>{suffix}</Text>
      ) : (
        suffix
      )}
    </View>
  );
}
