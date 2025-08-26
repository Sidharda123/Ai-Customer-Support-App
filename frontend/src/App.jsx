import React, { useState, useEffect, useRef } from 'react';
import './index.css';
import './App.css';

function App() {
  // State to store chat messages (user and bot)
  const [messages, setMessages] = useState([]);
  // State for the current message input field value
  const [inputValue, setInputValue] = useState('');
  // State to indicate if a bot response is currently loading
  const [isLoading, setIsLoading] = useState(false);
  // State for the current user's ID, persisted in localStorage
  const [userId, setUserId] = useState(localStorage.getItem('chatAppUserId') || `user-${Date.now()}`);
  // States for the FAQ upload form
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  // State to store existing FAQs fetched from the backend
  const [faqs, setFaqs] = useState([]);
  // Ref for auto-scrolling the chat container
  const chatContainerRef = useRef(null);
  // Backend URL (ensure this matches your Node.js server port)
  const backendUrl = 'http://localhost:3001';

  // Effect to save userId to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('chatAppUserId', userId);
  }, [userId]);

  // Effect to auto-scroll to the latest message in the chat
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // Effect to fetch chat history when the component mounts or userId changes
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await fetch(`${backendUrl}/api/history/${userId}`);
        const data = await response.json();
        if (response.ok) {
          setMessages(data.messages);
        } else {
          console.error('Failed to fetch chat history:', data.error);
        }
      } catch (error) {
        console.error('Error fetching chat history:', error);
      }
    };

    fetchHistory();
  }, [userId]);

  // Effect to fetch all existing FAQs when the component mounts
  useEffect(() => {
    const fetchFaqs = async () => {
      try {
        const response = await fetch(`${backendUrl}/api/admin/faqs`);
        const data = await response.json();
        if (response.ok) {
          setFaqs(data);
        } else {
          console.error('Failed to fetch FAQs:', data.error);
        }
      } catch (error) {
        console.error('Error fetching FAQs:', error);
      }
    };
    fetchFaqs();
  }, []);

  // Function to handle sending a new chat message
  const sendMessage = async (e) => {
    e.preventDefault(); // Prevent default form submission behavior
    if (!inputValue.trim()) return; // Don't send empty messages

    const newMessage = { sender: 'user', text: inputValue };
    setMessages((prev) => [...prev, newMessage]); // Add user message to state immediately
    setInputValue(''); // Clear input field
    setIsLoading(true); // Show loading indicator

    try {
      const response = await fetch(`${backendUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId, message: inputValue }),
      });

      const data = await response.json();
      if (response.ok) {
        setMessages((prev) => [...prev, { sender: 'bot', text: data.response }]); // Add bot's response
      } else {
        console.error('Failed to send message:', data.error);
        setMessages((prev) => [...prev, { sender: 'bot', text: 'Error: Could not get a response.' }]);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages((prev) => [...prev, { sender: 'bot', text: 'Error: Could not connect to the server.' }]);
    } finally {
      setIsLoading(false); // Hide loading indicator
    }
  };

  // Function to handle uploading a new FAQ
  const uploadFaq = async (e) => {
    e.preventDefault();
    if (!faqQuestion.trim() || !faqAnswer.trim()) {
      alert('Both question and answer are required for FAQ.');
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/api/admin/upload-faq`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: faqQuestion, answer: faqAnswer }),
      });

      const data = await response.json();
      if (response.ok) {
        setFaqs((prev) => [...prev, data.faq]); // Add new FAQ to the list
        setFaqQuestion(''); // Clear form fields
        setFaqAnswer('');
        alert('FAQ uploaded successfully!');
      } else {
        console.error('Failed to upload FAQ:', data.error);
        alert(`Error uploading FAQ: ${data.error}`);
      }
    } catch (error) {
      console.error('Error uploading FAQ:', error);
      alert('Error connecting to the server for FAQ upload.');
    }
  };

  // The following base64ToArrayBuffer and pcmToWav functions are provided
  // for completeness if you decide to implement Text-to-Speech (TTS) later.
  // They are not directly used in the current chat or FAQ functionality.

  // Helper function for Base64 to ArrayBuffer (for TTS)
  const base64ToArrayBuffer = (base64) => {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  };

  // Helper function to convert PCM to WAV (for TTS)
  const pcmToWav = (pcm16, sampleRate = 24000) => {
    const dataLength = pcm16.length * 2; // 16-bit PCM, so 2 bytes per sample
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);

    // RIFF identifier
    writeString(view, 0, 'RIFF');
    // File length
    view.setUint32(4, 36 + dataLength, true);
    // RIFF type
    writeString(view, 8, 'WAVE');
    // format chunk identifier
    writeString(view, 12, 'fmt ');
    // format chunk length
    view.setUint32(16, 16, true);
    // sample format (1 = PCM)
    view.setUint16(20, 1, true);
    // channel count
    view.setUint16(22, 1, true); // Mono
    // sample rate
    view.setUint32(24, sampleRate, true);
    // byte rate (sample rate * block align)
    view.setUint32(28, sampleRate * 2, true); // 1 channel * 2 bytes/sample
    // block align (channel count * bytes per sample)
    view.setUint16(32, 2, true); // 1 channel * 2 bytes/sample
    // bits per sample
    view.setUint16(34, 16, true);
    // data chunk identifier
    writeString(view, 36, 'data');
    // data chunk length
    view.setUint32(40, dataLength, true);

    // Write PCM data
    let offset = 44;
    for (let i = 0; i < pcm16.length; i++, offset += 2) {
      view.setInt16(offset, pcm16[i], true);
    }

    return new Blob([view], { type: 'audio/wav' });
  };

  const writeString = (view, offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };


  return (
    <div className="container">
      <div className="app-content">
        {/* Chat Interface */}
        <div className="chat-interface">
          <h1 className="chat-title">AI Customer Support</h1>
          <div ref={chatContainerRef} className="chat-messages-container">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`message-wrapper ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`message-bubble ${
                    msg.sender === 'user'
                      ? 'user-message'
                      : 'bot-message'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="message-wrapper justify-start">
                <div className="message-bubble bot-message">
                  <span className="typing-indicator">Typing...</span>
                </div>
              </div>
            )}
          </div>
          <form onSubmit={sendMessage} className="chat-input-form">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Type your message..."
              className="chat-input"
              disabled={isLoading}
            />
            <button
              type="submit"
              className="send-button"
              disabled={isLoading}
            >
              Send
            </button>
          </form>
          <p className="user-id-display">Your User ID: <span className="user-id">{userId}</span></p>
        </div>

        {/* Admin/FAQ Upload Interface */}
        <div className="admin-panel">
          <h2 className="admin-title">Admin Panel (FAQ)</h2>

          <form onSubmit={uploadFaq} className="faq-form">
            <div className="form-group">
              <label htmlFor="faqQuestion" className="form-label">FAQ Question</label>
              <input
                id="faqQuestion"
                type="text"
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                placeholder="E.g., What are your operating hours?"
                className="form-input"
              />
            </div>
            <div className="form-group">
              <label htmlFor="faqAnswer" className="form-label">FAQ Answer</label>
              <textarea
                id="faqAnswer"
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder="E.g., We are open from 9 AM to 5 PM, Monday to Friday."
                rows="4"
                className="form-textarea"
              ></textarea>
            </div>
            <button
              type="submit"
              className="upload-faq-button"
            >
              Upload FAQ
            </button>
          </form>

          <h3 className="existing-faqs-title">Existing FAQs</h3>
          <div className="existing-faqs-container">
            {faqs.length === 0 ? (
              <p className="no-faqs-message">No FAQs uploaded yet.</p>
            ) : (
              faqs.map((faq) => (
                <div key={faq._id} className="faq-item">
                  <p className="faq-question">{faq.question}</p>
                  <p className="faq-answer">{faq.answer}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      
    </div>
  );
}

export default App;