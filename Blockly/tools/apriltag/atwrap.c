// AprilTag 3（BSD-2）→ WebAssembly 包裝：灰階影像進、偵測結果＋姿態（邊長 1 的 tag）出
#include <stdlib.h>
#include <string.h>
#include "apriltag.h"
#include "tag36h11.h"
#include "apriltag_pose.h"
#define EXPORT __attribute__((visibility("default")))
static apriltag_detector_t *td = 0;
static apriltag_family_t *tf = 0;
static uint8_t *buf = 0; static int bufN = 0;
#define NF 26
static double res[NF * 64];
EXPORT int at_init(double decimate, double sigma, int refine) {
    if (!td) { tf = tag36h11_create(); td = apriltag_detector_create(); apriltag_detector_add_family_bits(td, tf, 1); }
    td->quad_decimate = (float)decimate; td->quad_sigma = (float)sigma; td->refine_edges = refine; td->nthreads = 1; td->decode_sharpening = 0.25;
    return 1;
}
EXPORT uint8_t *at_buffer(int n) { if (n > bufN) { free(buf); buf = (uint8_t *)malloc(n); bufN = n; } return buf; }
EXPORT double *at_results(void) { return res; }
EXPORT int at_detect(int w, int h, double fx, double fy, double cx, double cy) {
    image_u8_t im = { .width = w, .height = h, .stride = w, .buf = buf };
    zarray_t *dets = apriltag_detector_detect(td, &im);
    int n = zarray_size(dets); if (n > 64) n = 64;
    for (int i = 0; i < n; i++) {
        apriltag_detection_t *d; zarray_get(dets, i, &d);
        double *o = res + i * NF;
        o[0] = d->id; o[1] = d->hamming; o[2] = d->decision_margin; o[3] = d->c[0]; o[4] = d->c[1];
        for (int k = 0; k < 4; k++) { o[5 + k * 2] = d->p[k][0]; o[6 + k * 2] = d->p[k][1]; }
        apriltag_detection_info_t info = { .det = d, .tagsize = 1.0, .fx = fx, .fy = fy, .cx = cx, .cy = cy };
        apriltag_pose_t pose; double err = estimate_tag_pose(&info, &pose);
        for (int k = 0; k < 9; k++) o[13 + k] = pose.R->data[k];
        for (int k = 0; k < 3; k++) o[22 + k] = pose.t->data[k];
        o[25] = err;
        matd_destroy(pose.R); matd_destroy(pose.t);
    }
    apriltag_detections_destroy(dets);
    return n;
}
