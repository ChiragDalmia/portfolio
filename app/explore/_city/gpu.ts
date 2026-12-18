// Never block a frame waiting for a query. Disjoint results include
// context switches and resets and must not drive an adaptive decision.
type Timer={TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number};
export class GpuTimer {
  gl:WebGL2RenderingContext;
  ext:Timer|null;
  queries:WebGLQuery[]=[];
  latest=0;
  active=false;
  constructor(gl:WebGL2RenderingContext){
    this.gl=gl;
    this.ext=gl.getExtension("EXT_disjoint_timer_query_webgl2");
  }
  begin(){
    const {gl,ext,queries}=this;
    if(!ext||this.active)return;
    if(queries.length>0&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){this.dispose();return}
      const done=queries.shift()!;
      this.latest=gl.getQueryParameter(done,gl.QUERY_RESULT)/1e6;
      gl.deleteQuery(done);
    }
    if(queries.length>4)return;
    const item=gl.createQuery();if(!item)return;
    queries.push(item);
    this.active=true;gl.beginQuery(ext.TIME_ELAPSED_EXT,item);
  }
  end(){
    if(this.active&&this.ext)this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.active=false;
  }
  dispose(){
    this.end();
    for(const q of this.queries)this.gl.deleteQuery(q);
    this.queries=[];this.latest=0;
  }
}
