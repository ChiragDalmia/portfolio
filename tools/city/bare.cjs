// Notes inside a shader are text to the bundler, so they would travel to every visitor. Whole-line ones are taken out here.
module.exports=code=>code.replace(/^[ \t]*\/\/ [^\n]*\n/gm,"");
