// Test process only. Execute the real parameterised SQL against an in-memory
// PostgreSQL instance. Bound to loopback by e2e tests, with no shared secrets.
import {PGlite} from "@electric-sql/pglite";
if(process.env.PORT510_SQL_FIXTURE!=="memory"||process.env.POSTGRES_URL!=="postgresql://pilot:pilot@demo.test.invalid/port")
  throw Error("Missing the isolated test connection");
const db=new PGlite();
await db.exec(`
  CREATE TABLE comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),username text NOT NULL,name text,avatar_url text,content text NOT NULL,created_at timestamptz DEFAULT now());
  CREATE TABLE likes(slug text PRIMARY KEY,count integer NOT NULL);
  INSERT INTO comments(username,content,created_at)
    SELECT 'guest-'||i,'Tram stop '||i,now()-i*INTERVAL '1 hour' FROM generate_series(1,104) i;
  INSERT INTO comments(id,username,name,content) VALUES('ac79be1a-b5e3-42a9-a9ed-8941dd06dd0a','dockhand','<Ada>','<script>window.alert("hello")</script> Forecast is clear.');
`);
const original=globalThis.fetch;
globalThis.fetch=async(input,opts)=>{
  const url=typeof input==="string"?input:input.url??input.href;
  if(url!=="https://api.test.invalid/sql")return original(input,opts);
  const {query,params}=JSON.parse(opts.body);
  const data=await db.query(query,params,{rowMode:"array"});
  return Response.json({...data,rows:data.rows.map(row=>row.map(v=>v===null?null:String(v)))});
};
