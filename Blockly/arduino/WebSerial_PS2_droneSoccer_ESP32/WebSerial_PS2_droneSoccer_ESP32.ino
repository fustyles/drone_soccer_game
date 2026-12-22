//Generated Date: Tue, 22 Dec 2026 10:38:11 GMT

#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"
#include <PS2X_lib.h>
#define PS2_DAT        19
#define PS2_CMD        23
#define PS2_SEL        5
#define PS2_CLK        18
#define pressures   false
#define rumble      false
PS2X ps2x;
int ps2_error = 0;
byte ps2_type = 0;
String ps2_rotate[8] = {"ul","u","ur","r","dr","d","dl","l"};

int analogMax = 255;

void setup()
{
  Serial.begin(115200);
  delay(10);
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);
  delay(300);
  ps2_error = ps2x.config_gamepad(PS2_CLK, PS2_CMD, PS2_SEL, PS2_DAT, pressures, rumble);
  if (ps2_error==0)
    ps2_type = ps2x.readType();
  if ((ps2_error == 0)) {
    Serial.println("連接成功");
  } else {
    Serial.println("重啟開發板");
    delay(3000);
    ESP.restart();
  }
}

void loop()
{
  if (ps2_error != 0) return;
  if (ps2_type == 2)
    ps2x.read_gamepad();
  else
    ps2x.read_gamepad(false, 0);
  Serial.println((String(ps2x.Analog(PSS_LX))+String(",")+String(ps2x.Analog(PSS_LY))+String(",")+String(ps2x.Analog(PSS_RX))+String(",")+String(ps2x.Analog(PSS_RY))+String(",")+String(ps2x.ButtonPressed(PSB_R1))+String(",")+String(ps2x.ButtonPressed(PSB_R2))+String(",")+String(ps2x.ButtonPressed(PSB_L1))+String(",")+String(ps2x.ButtonPressed(PSB_L2))));
  delay(10);
}
