import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            res.cookies.set(name, value, options);
          });
        },
      },
    }
  );
  
  const { data: { session } } = await supabase.auth.getSession();
  
  let userProfile = null;
  if (session?.user) {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single();
      
      if (!error) {
        userProfile = profile;
      }
    } catch (error) {
      // Handle profile fetch error silently
    }
  }
  
  const protectedRoutes = [
    '/',
    '/dashboard',
    '/students', 
    '/student',
    '/profile',
    '/class',
    '/tests',
    '/api/delete-user'
  ];
  
  const teacherOnlyRoutes = [
    '/students',
    '/student',
    '/class',
    '/tests',
    '/api/delete-user'
  ];
  
  const parentOnlyRoutes = [
    '/student'
  ];
  
  const authRoutes = ['/auth'];
  
  const excludedAuthPaths = [
    '/auth/callback',
    '/auth/callback/client',
    '/auth/confirm',
    '/auth/reset-password'
  ];
  
  const currentPath = req.nextUrl.pathname;
  
  const isProtectedRoute = protectedRoutes.some(route => 
    currentPath.startsWith(route)
  );
  
  const isTeacherOnlyRoute = teacherOnlyRoutes.some(route => 
    currentPath.startsWith(route)
  );
  
  const isParentOnlyRoute = parentOnlyRoutes.some(route => 
    currentPath.startsWith(route)
  );
  
  const isAuthRoute = authRoutes.some(route => 
    currentPath.startsWith(route)
  );
  
  const isExcludedAuthPath = excludedAuthPaths.some(path => 
    currentPath.startsWith(path)
  );

  if (isExcludedAuthPath) {
    return res;
  }

  if (isProtectedRoute && !session) {
    return NextResponse.redirect(new URL('/auth', req.url));
  }
  
  if (currentPath === '/select-role') {
    if (session) {
      if (userProfile?.role) {
        return NextResponse.redirect(new URL('/dashboard', req.url));
      }
      return res;
    } else {
      return NextResponse.redirect(new URL('/auth', req.url));
    }
  }
  
  if (session && currentPath === '/') {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }
  
  if (isAuthRoute && session) {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }
  
  if (session && userProfile) {
    if (isTeacherOnlyRoute && userProfile.role !== 'teacher') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
    
    if (isParentOnlyRoute && userProfile.role !== 'parent') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }
  } else if (session && !userProfile) {
    if (isProtectedRoute && currentPath !== '/select-role') {
      // For protected routes, allow access and let client-side handle the profile loading
      // This prevents redirect loops when the profile is still being fetched
      return res;
    }
  }
  
  return res;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico)).*)',
  ],
};