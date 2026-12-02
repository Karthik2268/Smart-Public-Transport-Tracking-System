"use client";

import { useState } from 'react';
import { Header } from '@/components/header';
import { useI18n } from '@/context/i18n';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Mail, Send } from 'lucide-react';

const CONTACT_EMAIL = 'karthik45256@gmail.com';

export default function MessagesPage() {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setError('Please enter a subject and message.');
      return;
    }
    setError('');
    const body = `Name: ${name || 'Not provided'}\nReply email: ${replyEmail || 'Not provided'}\n\n${message.trim()}`;
    const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <Header />
      <main className="flex flex-1 items-center justify-center p-4">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <div className="mb-2 flex justify-center"><Mail className="h-12 w-12 text-primary" /></div>
            <CardTitle className="text-center text-3xl font-headline">{t('Messages')}</CardTitle>
            <CardDescription className="text-center">Send feedback or a support request to the NavioBus team.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={sendMessage} className="space-y-4">
              <div><label className="mb-1 block text-sm font-medium">Your name (optional)</label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /></div>
              <div><label className="mb-1 block text-sm font-medium">Reply email (optional)</label><Input type="email" value={replyEmail} onChange={e => setReplyEmail(e.target.value)} placeholder="you@example.com" /></div>
              <div><label className="mb-1 block text-sm font-medium">Subject</label><Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Support / feedback / feature request" required /></div>
              <div><label className="mb-1 block text-sm font-medium">Message</label><Textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Type your message here..." rows={6} required /></div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full"><Send className="mr-2 h-4 w-4" />Open email to send message</Button>
              <p className="text-xs text-muted-foreground">Your default email app will open addressed to {CONTACT_EMAIL}. Press Send in that app to deliver the message.</p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
