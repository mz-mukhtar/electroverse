// DigitalJS uses jQuery UI, whose files expect a global jQuery. This module
// has to be imported before DigitalJS.
import jquery from "jquery";

Object.assign(globalThis, { jQuery: jquery, $: jquery });
