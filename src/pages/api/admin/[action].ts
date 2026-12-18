import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { type Env, handleAdmin } from '../../../lib/api.ts';

export const prerender = false;

export const ALL: APIRoute = ({ params, request }) =>
  handleAdmin(params.action ?? '', request, env as Env);
