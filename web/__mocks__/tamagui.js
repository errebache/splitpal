const React = require('react');

const YStack = ({ children, ...props }) => React.createElement('div', props, children);
const XStack = ({ children, ...props }) => React.createElement('div', props, children);
const Text = ({ children, ...props }) => React.createElement('span', props, children);
const Input = ({ onChangeText, value, placeholder, secureTextEntry, ...props }) =>
  React.createElement('input', {
    value: value || '',
    placeholder,
    type: secureTextEntry ? 'password' : 'text',
    onChange: onChangeText ? (e) => onChangeText(e.target.value) : undefined,
    ...props,
  });
const Button = ({ children, onPress, disabled, tag, type, ...props }) =>
  React.createElement(tag || 'button', { onClick: onPress, disabled, type, ...props }, children);
const Spinner = () => React.createElement('span', { role: 'status' }, 'Loading...');
const ScrollView = ({ children, ...props }) => React.createElement('div', props, children);
const Switch = ({ children, checked, onCheckedChange, ...props }) =>
  React.createElement('input', { type: 'checkbox', checked, onChange: onCheckedChange, ...props }, children);
Switch.Thumb = () => null;
const TamaguiProvider = ({ children }) => children;

module.exports = {
  YStack,
  XStack,
  Text,
  Input,
  Button,
  Spinner,
  ScrollView,
  Switch,
  TamaguiProvider,
};
