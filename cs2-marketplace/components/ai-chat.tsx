"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Bot, ChevronDown, Send, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { buildChatContent, getChatAnswer } from "@/lib/ai-chat-content"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

interface Message {
  id: number
  role: "user" | "bot"
  text: string
}

function renderText(text: string) {
  return text.split("\n").map((line, li) => (
    <span key={li}>
      {line.split(/\*\*(.*?)\*\*/g).map((p, i) =>
        i % 2 === 1 ? <strong key={i}>{p}</strong> : <span key={i}>{p}</span>,
      )}
      {li < text.split("\n").length - 1 && <br />}
    </span>
  ))
}

let msgId = 0

export function AiChat() {
  const { lang, t } = useI18n()
  const content = useMemo(() => buildChatContent(t), [lang, t])

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: msgId++, role: "bot", text: content.welcome },
  ])
  const [input, setInput] = useState("")
  const [typing, setTyping] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setMessages([{ id: msgId++, role: "bot", text: content.welcome }])
  }, [content.welcome])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 100)
  }, [open])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages, typing])

  const send = (text?: string) => {
    const msg = (text ?? input).trim()
    if (!msg) return
    setMessages((prev) => [...prev, { id: msgId++, role: "user", text: msg }])
    setInput("")
    setTyping(true)
    setTimeout(() => {
      setTyping(false)
      setMessages((prev) => [
        ...prev,
        { id: msgId++, role: "bot", text: getChatAnswer(msg, content) },
      ])
    }, 500 + Math.random() * 500)
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-12 right-4 z-40 flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-all hover:bg-primary/90 hover:scale-105"
        style={{ width: 52, height: 52 }}
        aria-label={content.ui.ariaLabel}
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <Bot className="h-6 w-6" />}
      </button>

      {open && (
        <div
          className="fixed bottom-20 right-4 z-40 flex w-[340px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          style={{ maxHeight: 500 }}
        >
          <div className="flex items-center gap-3 border-b border-border bg-primary/10 px-4 py-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-foreground">{content.ui.title}</p>
              <p className="flex items-center gap-1 text-[10px] text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-success" /> {content.ui.online}
              </p>
            </div>
            <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="scrollbar-skinapex flex-1 space-y-3 overflow-y-auto px-3 py-3 pr-2"
            style={{ maxHeight: 340 }}
          >
            {messages.map((msg, idx) => (
              <div key={msg.id}>
                <div className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                  {msg.role === "bot" && (
                    <div className="mr-2 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/20">
                      <Bot className="h-3.5 w-3.5 text-primary" />
                    </div>
                  )}
                  <div
                    className={cn(
                      "max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed",
                      msg.role === "user"
                        ? "rounded-tr-sm bg-primary text-primary-foreground"
                        : "rounded-tl-sm bg-input text-foreground",
                    )}
                  >
                    {renderText(msg.text)}
                  </div>
                </div>
                {idx === 0 && msg.role === "bot" && (
                  <div className="mt-2 ml-8 flex flex-wrap gap-1.5">
                    {content.suggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[10px] font-medium text-primary transition-colors hover:bg-primary/20"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {typing && (
              <div className="flex justify-start">
                <div className="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary/20">
                  <Bot className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-input px-3 py-2">
                  <span className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="h-1.5 w-1.5 rounded-full bg-muted-foreground animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2 border-t border-border px-3 py-2">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
              placeholder={content.ui.placeholder}
              className="h-9 border-border bg-input text-xs text-foreground placeholder:text-muted-foreground"
            />
            <Button
              size="sm"
              onClick={() => send()}
              disabled={!input.trim() || typing}
              className="h-9 w-9 shrink-0 bg-primary p-0 hover:bg-primary/90"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </>
  )
}