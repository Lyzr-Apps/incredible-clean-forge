'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Menu, Send, Plus, Trash2, MessageCircle } from 'lucide-react'

interface Message {
  id: string
  text: string
  sender: 'user' | 'ai'
  timestamp: Date
}

interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
}

const SUGGESTED_PROMPTS = [
  'What topics can you help me with?',
  'Can you help me learn something new?',
  'I need help with a project'
]

const CHAT_AGENT_ID = '692d992acebc7452a290282a'

export default function HomePage() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)

  const getCurrentConversation = () => {
    return conversations.find(c => c.id === currentConversationId)
  }

  // Initialize first conversation on mount
  useEffect(() => {
    const newConversation: Conversation = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      createdAt: new Date()
    }
    setConversations([newConversation])
    setCurrentConversationId(newConversation.id)
  }, [])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [conversations, currentConversationId])

  const updateConversationTitle = (conversationId: string, messages: Message[]) => {
    setConversations(prev =>
      prev.map(conv =>
        conv.id === conversationId && conv.title === 'New Chat' && messages.length > 0
          ? { ...conv, title: messages[0].text.substring(0, 30) + '...' }
          : conv
      )
    )
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputValue.trim() || isLoading) return

    const currentConv = getCurrentConversation()
    if (!currentConv) return

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputValue,
      sender: 'user',
      timestamp: new Date()
    }

    setConversations(prev =>
      prev.map(conv =>
        conv.id === currentConversationId
          ? { ...conv, messages: [...conv.messages, userMessage] }
          : conv
      )
    )

    setInputValue('')
    setIsLoading(true)

    try {
      // Prepare conversation history for context
      const conversationHistory = currentConv.messages.map(msg => ({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.text
      }))

      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputValue,
          agent_id: CHAT_AGENT_ID,
          conversation_history: conversationHistory
        })
      })

      const data = await response.json()

      if (data.success && data.response) {
        // Extract the AI response text with multiple fallbacks
        const aiResponseText = data.response?.result
          ?? data.response?.response
          ?? (typeof data.response === 'string' ? data.response : null)
          ?? 'I understood your message but had trouble generating a response.'

        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          text: aiResponseText,
          sender: 'ai',
          timestamp: new Date()
        }

        setConversations(prev =>
          prev.map(conv =>
            conv.id === currentConversationId
              ? { ...conv, messages: [...conv.messages, aiMessage] }
              : conv
          )
        )

        updateConversationTitle(currentConversationId!, [...currentConv.messages, userMessage, aiMessage])
      }
    } catch (error) {
      console.error('Error calling AI agent:', error)

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: 'Sorry, I encountered an error processing your message. Please try again.',
        sender: 'ai',
        timestamp: new Date()
      }

      setConversations(prev =>
        prev.map(conv =>
          conv.id === currentConversationId
            ? { ...conv, messages: [...conv.messages, errorMessage] }
            : conv
        )
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleNewChat = () => {
    const newConversation: Conversation = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [],
      createdAt: new Date()
    }
    setConversations(prev => [newConversation, ...prev])
    setCurrentConversationId(newConversation.id)
  }

  const handleDeleteConversation = (id: string) => {
    const remaining = conversations.filter(c => c.id !== id)
    setConversations(remaining)

    if (currentConversationId === id) {
      const nextConv = remaining[0]
      setCurrentConversationId(nextConv?.id || null)

      if (!nextConv) {
        handleNewChat()
      }
    }
  }

  const handleSelectConversation = (id: string) => {
    setCurrentConversationId(id)
    setSidebarOpen(false)
  }

  const currentConv = getCurrentConversation()

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Sidebar */}
      <div
        className={`${
          sidebarOpen ? 'w-64' : 'w-0'
        } bg-slate-100 border-r border-slate-200 flex flex-col transition-all duration-300 overflow-hidden`}
      >
        <div className="p-4 border-b border-slate-200">
          <Button
            onClick={handleNewChat}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white"
          >
            <Plus size={18} className="mr-2" />
            New Chat
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="p-3 space-y-2">
            {conversations.map(conv => (
              <div
                key={conv.id}
                className={`p-3 rounded-lg cursor-pointer transition-colors ${
                  currentConversationId === conv.id
                    ? 'bg-slate-200'
                    : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <div
                  onClick={() => handleSelectConversation(conv.id)}
                  className="flex-1 min-w-0"
                >
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {conv.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {conv.createdAt.toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={e => {
                    e.stopPropagation()
                    handleDeleteConversation(conv.id)
                  }}
                  className="mt-2 p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-600"
          >
            <Menu size={20} />
          </button>
          <h1 className="text-xl font-semibold text-slate-900">Knowledge Assistant</h1>
        </div>

        {/* Messages Area */}
        <ScrollArea className="flex-1 px-6 py-6">
          <div className="max-w-2xl mx-auto space-y-4">
            {currentConv && currentConv.messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-12">
                <MessageCircle size={48} className="text-slate-300 mb-4" />
                <h2 className="text-2xl font-semibold text-slate-900 mb-2">
                  Start a conversation
                </h2>
                <p className="text-slate-600 mb-8">
                  Ask me anything and I'll help you get the answers you need
                </p>
                <div className="space-y-2 w-full">
                  {SUGGESTED_PROMPTS.map(prompt => (
                    <button
                      key={prompt}
                      onClick={() => {
                        setInputValue(prompt)
                      }}
                      className="w-full p-3 text-left rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {currentConv?.messages.map(message => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.sender === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-md px-4 py-3 rounded-lg ${
                        message.sender === 'user'
                          ? 'bg-slate-900 text-white rounded-br-none'
                          : 'bg-slate-200 text-slate-900 rounded-bl-none'
                      }`}
                    >
                      <p className="text-sm leading-relaxed">{message.text}</p>
                      <p
                        className={`text-xs mt-2 ${
                          message.sender === 'user'
                            ? 'text-slate-300'
                            : 'text-slate-600'
                        }`}
                      >
                        {message.timestamp.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-slate-200 text-slate-900 px-4 py-3 rounded-lg rounded-bl-none">
                      <div className="flex gap-2">
                        <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce" />
                        <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce delay-100" />
                        <div className="w-2 h-2 bg-slate-500 rounded-full animate-bounce delay-200" />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={scrollRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="bg-white border-t border-slate-200 px-6 py-4">
          <form onSubmit={handleSendMessage} className="max-w-2xl mx-auto flex gap-3">
            <Input
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              placeholder="Type your message..."
              disabled={isLoading}
              className="flex-1 h-12 bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-500"
              autoFocus
            />
            <Button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="h-12 w-12 p-0 bg-slate-900 hover:bg-slate-800 text-white rounded-lg"
            >
              <Send size={18} />
            </Button>
          </form>
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        .animate-bounce {
          animation: bounce 1s infinite;
        }
        .delay-100 {
          animation-delay: 0.1s;
        }
        .delay-200 {
          animation-delay: 0.2s;
        }
      `}</style>
    </div>
  )
}
