import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');

  if (code) {
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) => {
                cookieStore.set(name, value, options);
              });
            } catch {
              // Ignore if called from Server Component
            }
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error('Error exchanging code for session:', error);
      return NextResponse.redirect(new URL('/auth?error=Authentication failed', requestUrl.origin));
    }

    if (data.user) {
      // Check if this is an OAuth user (has provider in app_metadata)
      const isOAuthUser = data.user.app_metadata?.provider === 'google';
      
      // For OAuth users, ensure they have a profile
      if (isOAuthUser) {
        // Check if OAuth user has a profile
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, role')
          .eq('id', data.user.id)
          .maybeSingle();

        // If profile doesn't exist, create it
        if (!profile && !profileError) {
          const { error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: data.user.id,
              full_name: data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'User',
              email: data.user.email,
              role: null, // OAuth users need to select their role
              avatar_url: data.user.user_metadata?.avatar_url || null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            });

          if (insertError) {
            console.error('Error creating profile for OAuth user:', insertError);
          }
        }

        // Check role status
        if (profile?.role) {
          // OAuth user has a role, redirect to dashboard
          return NextResponse.redirect(new URL('/dashboard', requestUrl.origin));
        } else {
          // OAuth user doesn't have a role, redirect to select-role
          return NextResponse.redirect(new URL('/select-role', requestUrl.origin));
        }
      } else {
        // Email user, redirect to dashboard (role should already be set during signup)
        return NextResponse.redirect(new URL('/dashboard', requestUrl.origin));
      }
    }
  }

  return NextResponse.redirect(new URL('/auth', requestUrl.origin));
}