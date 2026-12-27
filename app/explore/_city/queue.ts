// How far the graphics card is behind the page. Asking it anything while it is busy makes the page wait, so whatever can wait asks here first.
export class Queue {
  gl:WebGL2RenderingContext;sent?:WebGLSync|null;
  constructor(gl:WebGL2RenderingContext){this.gl=gl}
  // Everything sent up to now has to be done before the queue is clear again.
  mark(){const {gl}=this;if(this.sent)gl.deleteSync(this.sent);this.sent=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
  get clear(){
    const {gl,sent}=this;if(!sent||gl.isContextLost())return true;if(gl.getSyncParameter(sent,gl.SYNC_STATUS)!==gl.SIGNALED)return false;
    gl.deleteSync(sent);this.sent=null;return true;
  }
  async drained(ms:number){this.mark();for(const end=performance.now()+ms;!this.clear&&performance.now()<end;)await new Promise(done=>setTimeout(done,4))}
}
