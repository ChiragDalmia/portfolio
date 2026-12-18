import NextAuth from "next-auth";
import GithubProvider from "next-auth/providers/github";
import type { NextAuthConfig } from "next-auth";

export const config = {
  providers: [
    GithubProvider({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
  ],
  // Never serve Auth.js's unbranded sign-in, sign-out or error pages: a bare
  // "Sign in with GitHub" page on this domain got the site flagged as deceptive
  // by Google Safe Browsing. The Guestlog is the only sign-in surface.
  pages: { signIn: "/guestlog", signOut: "/guestlog", error: "/guestlog" },
  callbacks: {
    async jwt({ token, profile, account }) {
      if (profile) {
        token.username = profile.login;
        // Bind edit access to GitHub's stable, provider-verified account ID.
        // Older tokens remain usable for the regular Guestlog.
        if(account?.provider==="github"&&account.providerAccountId===String(profile.id)&&/^[1-9]\d{0,19}$/.test(account.providerAccountId))
          token.githubId=account.providerAccountId;
        else delete token.githubId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.username = token.username as string;
        if(typeof token.githubId==="string")session.user.githubId=token.githubId;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(config);

declare module "next-auth" {
  interface Session {
    user: {
      name?: string | null;
      email?: string | null;
      image?: string | null;
      username?: string | null;
      githubId?: string;
    };
  }
  interface Profile {
    login: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    username?: string;
    githubId?: string;
  }
}
