import {auth} from "@/lib/auth";
import {editorEndpoint} from "@/lib/city-editor";

export const runtime = "nodejs";
export const POST = editorEndpoint(async () => (await auth())?.user.githubId);
