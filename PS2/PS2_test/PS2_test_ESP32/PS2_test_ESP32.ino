//Generated Date: Thu, 31 Dec 2026 02:01:40 GMT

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

String ps2_stick_direction4(boolean position) {
  float X = analogMax/2;
  float Y = analogMax/2;
  if (position) {
    X = ps2x.Analog(PSS_LX);
    Y = ps2x.Analog(PSS_LY);
  } else {
    X = ps2x.Analog(PSS_RX);
    Y = ps2x.Analog(PSS_RY);
  }
  if ((X == 128 && Y == 127) || (X == 127 && Y == 128) || (X == 128 && Y == 128) || (X == 127 && Y == 127))   return "x";  float upper = analogMax/2+analogMax/(2*1.414);
  float lower = analogMax/2-analogMax/(2*1.414);
  if (X>=lower&&X<=upper&&Y<=lower)  return ps2_rotate[1];
  if (X>=upper&&Y>=lower&&Y<=upper)  return ps2_rotate[3];
  if (X>=lower&&X<=upper&&Y>=upper)  return ps2_rotate[5];
  if (X<=lower&&Y>=lower&&Y<=upper)  return ps2_rotate[7];
  return "x";
}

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
  if (ps2x.ButtonPressed(PSB_START)) {
    Serial.println("START");
  } else if (ps2x.ButtonPressed(PSB_SELECT)) {
    Serial.println("SELECT");
  }
  if (ps2x.ButtonPressed(PSB_PAD_UP)) {
    Serial.println("上");
  } else if (ps2x.ButtonPressed(PSB_PAD_RIGHT)) {
    Serial.println("右");
  } else if (ps2x.ButtonPressed(PSB_PAD_DOWN)) {
    Serial.println("下");
  } else if (ps2x.ButtonPressed(PSB_PAD_LEFT)) {
    Serial.println("左");
  }
  if (ps2x.ButtonPressed(PSB_TRIANGLE)) {
    Serial.println("綠");
  } else if (ps2x.ButtonPressed(PSB_CIRCLE)) {
    Serial.println("紅");
  } else if (ps2x.ButtonPressed(PSB_CROSS)) {
    Serial.println("藍");
  } else if (ps2x.ButtonPressed(PSB_SQUARE)) {
    Serial.println("粉紅");
  }
  if (ps2x.ButtonPressed(PSB_L1)) {
    Serial.println("L1");
  } else if (ps2x.ButtonPressed(PSB_L2)) {
    Serial.println("L2");
  } else if (ps2x.ButtonPressed(PSB_L3)) {
    Serial.println("L3");
  } else if (ps2x.ButtonPressed(PSB_R1)) {
    Serial.println("R1");
  } else if (ps2x.ButtonPressed(PSB_R2)) {
    Serial.println("R2");
  } else if (ps2x.ButtonPressed(PSB_R3)) {
    Serial.println("R3");
  }
  if ((ps2_stick_direction4(true)=="u")) {
    Serial.println("L上");
  } else if ((ps2_stick_direction4(true)=="r")) {
    Serial.println("L右");
  } else if ((ps2_stick_direction4(true)=="d")) {
    Serial.println("L下");
  } else if ((ps2_stick_direction4(true)=="l")) {
    Serial.println("L左");
  }
  if ((ps2_stick_direction4(false)=="u")) {
    Serial.println("R上");
  } else if ((ps2_stick_direction4(false)=="r")) {
    Serial.println("R右");
  } else if ((ps2_stick_direction4(false)=="d")) {
    Serial.println("R下");
  } else if ((ps2_stick_direction4(false)=="l")) {
    Serial.println("R左");
  }
  delay(50);
}
