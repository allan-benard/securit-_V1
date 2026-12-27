// Password field with show / hide button.
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password">
      <input {...props} type={visible ? "text" : "password"} className="input" />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        {visible ? <EyeOff className="icon" /> : <Eye className="icon" />}
      </button>
    </div>
  );
}
