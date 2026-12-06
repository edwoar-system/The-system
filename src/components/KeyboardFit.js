// Inside a Modal: moves the content up when the keyboard opens, so a sheet with a text field stays visible.
import { KeyboardAvoidingView, Platform } from "react-native";

export default function KeyboardFit({ children }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}
