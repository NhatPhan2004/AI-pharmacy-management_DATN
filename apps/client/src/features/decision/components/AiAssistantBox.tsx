import React, { useState } from "react";
import { Bot, Send, Sparkles } from "lucide-react";
import styles from "./AiAssistantBox.module.scss";

interface AiAssistantBoxProps {
  executiveSummary: string;
  onAsk: (question: string) => Promise<string>;
}

const QUICK_PROMPTS = [
  "Thuốc nào sắp hết hàng cần nhập gấp?",
  "Lô nào cận hạn FEFO cần đẩy xuất trước?",
  "Tóm tắt rủi ro tồn kho & dự báo hôm nay",
];

export const AiAssistantBox: React.FC<AiAssistantBoxProps> = ({
  executiveSummary,
  onAsk,
}) => {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(executiveSummary);
  const [asking, setAsking] = useState(false);

  const runQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || asking) return;
    setAsking(true);
    try {
      const reply = await onAsk(trimmed);
      setAnswer(reply);
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runQuestion(question);
  };

  return (
    <div className={styles.box}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <Bot size={18} />
          <h3>Trợ lý Ngôn ngữ AI — Phân tích & Dự báo</h3>
        </div>
        <span className={styles.pill}>
          <Sparkles size={12} /> AI Live
        </span>
      </div>

      <div className={styles.quickRow}>
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className={styles.quickBtn}
            onClick={() => {
              setQuestion(prompt);
              void runQuestion(prompt);
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Hỏi AI về ROP, dự báo nhu cầu, lô cận hạn FEFO..."
        />
        <button type="submit" disabled={asking}>
          <Send size={15} />
          {asking ? "Đang phân tích..." : "Hỏi AI"}
        </button>
      </form>

      <div className={styles.answerBox}>
        <pre>{answer || executiveSummary}</pre>
      </div>
    </div>
  );
};
