"""Build the unconfigured ThreadDock template in a private, short work directory."""
import importlib.metadata
import pathlib
import shutil
import subprocess
import sys
import esphome

P = pathlib.Path
source = P(__file__).resolve().parent
work = P.cwd()
if work == source or work.is_relative_to(source.parent):
    sys.exit('Run from a dedicated build directory outside the repository.')
if importlib.metadata.version("esphome") != "2026.12.2":
    sys.exit("Install esphome==2026.12.2 in a virtual environment.")
module = work / "components" / "openthread"
shutil.copytree(P(esphome.__file__).parent / "components" / "openthread", module, dirs_exist_ok=True)
cpp = module / "openthread_esp.cpp"
code = cpp.read_text(encoding="utf-8")
start = code.index('      constexpr size_t len = (sizeof(USE_OPENTHREAD_TLVS)')
end = code.index('      dataset.mLength = len;', start) + len('      dataset.mLength = len;')
code = code[:start] + """      // ThreadDock supplies raw TLVs, never a compiled-in household dataset.
      const unsigned size = td_profile[17];
      if (size == 0 || size > sizeof(dataset.mTlvs)) {
        this->mark_task_failed_(LOG_STR("Unconfigured ThreadDock template"));
        launch_mainloop = false;
      } else {
        for (unsigned i = 0; i < size; ++i) dataset.mTlvs[i] = td_profile[18 + i];
        dataset.mLength = size;
      }""" + code[end:]
marker = '#include "freertos/task.h"'
assert code.count(marker) == 1
code = code.replace(marker, marker + """
#include "driver/gpio.h"
// The volatile reads keep the personalized profile in the linked image.
static const volatile unsigned char td_profile[272] = "TD03-ESP32C6-FTDx";
""")
marker = '  ESP_ERROR_CHECK(esp_openthread_init(&config));'
assert code.count(marker) == 1
code = code.replace(marker, """  if (td_profile[16] != 'E' && td_profile[16] != 'I') {
    this->mark_task_failed_(LOG_STR("Missing ThreadDock antenna profile"));
    vTaskDelete(nullptr);
    return;
  }
  gpio_set_direction(GPIO_NUM_3, GPIO_MODE_OUTPUT);
  gpio_set_level(GPIO_NUM_3, 0);
  vTaskDelay(pdMS_TO_TICKS(100));
  gpio_set_direction(GPIO_NUM_14, GPIO_MODE_OUTPUT);
  gpio_set_level(GPIO_NUM_14, td_profile[16] == 'E' ? 1 : 0);
""" + marker)
cpp.write_text(code, encoding="utf-8")
shutil.copyfile(source / "router.yaml", work / "router.yaml")
subprocess.run([sys.executable, "-m", "esphome", "compile", "router.yaml"], check=True)
folder = work / ".esphome" / "build" / "td-extender"
factory, = folder.rglob("firmware.factory.bin")
raw = factory.read_bytes()
assert raw.count(b"TD03-ESP32C6-FTDx" + bytes(255)) == 1
assert raw[0] == raw[0x10000] == 0xe9
target = source / "router-base.bin"
target.write_bytes(raw)
print('Unconfigured factory image ready at', target)
