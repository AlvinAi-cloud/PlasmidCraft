// Release engineers run this on the signing host, on the final distributable files.
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";

const run = (tool,args,options = {}) => execFileSync(tool,args,{
  stdio:"inherit", ...options,
});
const inputs = process.argv.slice(2);
function verify() {
  const mac = process.platform === "darwin";
  if (!mac && process.platform !== "win32")
    throw new Error("Run on macOS for app/DMG files or on Windows for executable files.");
  const types = mac ? [".app",".dmg"] : [".exe",".exe"];
  if (inputs.length !== 2 || inputs.some((s,i)=>!s.toLowerCase().endsWith(types[i])))
    throw new Error("Usage: node scripts/verify-signing.mjs " +
      (mac ? "PlasmidCraft.app installer.dmg" : "plasmidcraft-desktop.exe installer.exe"));
  const paths = inputs.map(file=>{
    if (!existsSync(file)) throw new Error("Missing file: " + file);
    return realpathSync(file);
  });
  if (paths[0] === paths[1]) throw new Error("Supply the application and the installer separately.");
  if (mac) {
    for (const [index,file] of paths.entries()) {
      run("/usr/bin/codesign",["--verify","--strict","--verbose=2", ...(!index ? ["--deep"] : []),file]);
      // Security framework must accept both the trusted signature chain and the
      // team identity. In particular a valid ad hoc test signature does not qualify.
      const req = "anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists";
      run("/usr/bin/codesign",["--verify","--test-requirement","="+req,file]);
      run("/usr/sbin/spctl",["--assess","--type",index ? "open" : "execute",
        ...(index ? ["--context", "context:primary-signature"] : []),"--verbose=4",file]);
      run("/usr/bin/xcrun",["stapler","validate",file]);
    }
  } else {
    const check = [
      "$ErrorActionPreference = 'Stop'",
      "$app = Get-AuthenticodeSignature -LiteralPath $env:PC_VERIFY_APP",
      "$installer = Get-AuthenticodeSignature -LiteralPath $env:PC_VERIFY_INSTALLER",
      "foreach ($signature in @($app, $installer)) {",
      "  if ($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate) { throw 'A valid timestamped signature is required.' }",
      "  Write-Output $signature.SignerCertificate.Subject",
      "}",
      "if ($app.SignerCertificate.Subject -ne $installer.SignerCertificate.Subject) { throw 'Publisher identities differ.' }",
    ].join("\n");
    run("powershell.exe",["-NoProfile","-NonInteractive","-Command",check],{
      env:{...process.env,PC_VERIFY_APP:paths[0],PC_VERIFY_INSTALLER:paths[1]},
    });
  }
  console.log("Verified the application and installer signatures.");
}
try { verify(); } catch (err) { console.error(err.message); process.exitCode = 1; }
