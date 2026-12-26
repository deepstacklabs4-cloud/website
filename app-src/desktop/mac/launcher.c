/* Starts Table Reads inside its .app bundle: runs the Neutralino binary next to it
   with the app folder set to Contents/Resources (where resources.neu lives). */
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <mach-o/dyld.h>

int main(int argc, char **argv) {
  char exe[PATH_MAX], real[PATH_MAX], bin[PATH_MAX], res[PATH_MAX], arg[PATH_MAX + 16];
  uint32_t size = sizeof(exe);
  if (_NSGetExecutablePath(exe, &size) != 0 || !realpath(exe, real)) return 1;
  char *slash = strrchr(real, '/');
  if (!slash) return 1;
  *slash = 0; /* real = .../Contents/MacOS */
  snprintf(bin, sizeof(bin), "%s/TableReadsCore", real);
  snprintf(res, sizeof(res), "%s/../Resources", real);
  if (!realpath(res, exe)) return 1;
  chdir(exe);
  snprintf(arg, sizeof(arg), "--path=%s", exe);
  char *args[] = { bin, arg, NULL };
  execv(bin, args);
  perror("TableReads");
  return 1;
}
