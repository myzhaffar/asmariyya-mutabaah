'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { supabase } from '@/integrations/supabase/client';

function OAuthCallbackClientContent() {
  const searchParams = useSearchParams();
  const next = searchParams.get('next');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleOAuthCallback = async () => {
      try {
        if (typeof window !== 'undefined' && window.location.hash.includes('access_token')) {
          const hash = window.location.hash.substring(1);
          
          if (!hash) {
            setError('No authentication data found');
            return;
          }
          
          const params = new URLSearchParams();
          const pairs = hash.split('&');
          pairs.forEach(pair => {
            const [key, value] = pair.split('=');
            if (key && value) {
              params.set(decodeURIComponent(key), decodeURIComponent(value));
            }
          });
          
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');
          const tokenType = params.get('token_type');
          const expiresIn = params.get('expires_in');
          
          if (accessToken && refreshToken && tokenType && expiresIn) {
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            
            if (sessionError) {
              setError('Failed to set authentication session');
              return;
            }
            
            window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
            
            if (next) {
              window.location.href = next;
            } else {
              window.location.href = '/dashboard';
            }
          } else {
            setError('Missing authentication tokens');
          }
        } else {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            if (next) {
              window.location.href = next;
            } else {
              window.location.href = '/dashboard';
            }
          } else {
            setError('No authentication data found');
          }
        }
      } catch (err) {
        setError('Error processing authentication');
      }
    };
    
    if (typeof window !== 'undefined') {
      handleOAuthCallback();
    }
  }, [next]);
  
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-teal-50 flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-muted-foreground">Authentication failed: {error}</p>
          <button 
            onClick={() => window.location.href = `/auth${next ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="mt-4 px-4 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
        <p className="text-muted-foreground">Processing authentication...</p>
      </div>
    </div>
  );
}

export default function OAuthCallbackClient() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-teal-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4"></div>
          <p className="text-muted-foreground">Processing authentication...</p>
        </div>
      </div>
    }>
      <OAuthCallbackClientContent />
    </Suspense>
  );
}