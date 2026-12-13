#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <arpa/inet.h>
#import <dispatch/dispatch.h>
#import <errno.h>
#import <netinet/in.h>
#import <stdio.h>
#import <string.h>
#import <sys/socket.h>
#import <unistd.h>

@interface AppHTTPServer : NSObject
@property(nonatomic, readonly) NSInteger port;
- (BOOL)start;
- (void)stop;
@end

@implementation AppHTTPServer {
  int _listenFD;
  BOOL _running;
}

- (instancetype)init {
  self = [super init];
  if (self) {
    _listenFD = -1;
    _running = NO;
  }
  return self;
}

- (BOOL)start {
  if (_listenFD >= 0) {
    return YES;
  }

  int fd = socket(AF_INET, SOCK_STREAM, 0);
  if (fd < 0) {
    NSLog(@"LocalMind server: socket failed: %s", strerror(errno));
    return NO;
  }

  int one = 1;
  setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &one, sizeof(one));
  setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof(one));

  struct sockaddr_in addr;
  memset(&addr, 0, sizeof(addr));
  addr.sin_len = (uint8_t)sizeof(addr);
  addr.sin_family = AF_INET;
  addr.sin_port = 0;
  addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

  if (bind(fd, (const struct sockaddr *)&addr, (socklen_t)sizeof(addr)) < 0) {
    NSLog(@"LocalMind server: bind failed: %s", strerror(errno));
    close(fd);
    return NO;
  }

  socklen_t len = (socklen_t)sizeof(addr);
  if (getsockname(fd, (struct sockaddr *)&addr, &len) < 0) {
    NSLog(@"LocalMind server: getsockname failed: %s", strerror(errno));
    close(fd);
    return NO;
  }

  if (listen(fd, 16) < 0) {
    NSLog(@"LocalMind server: listen failed: %s", strerror(errno));
    close(fd);
    return NO;
  }

  _listenFD = fd;
  _port = (NSInteger)ntohs(addr.sin_port);
  _running = YES;

  dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_DEFAULT, 0), ^{
    [self serve];
  });

  return YES;
}

- (void)stop {
  _running = NO;
  if (_listenFD >= 0) {
    close(_listenFD);
    _listenFD = -1;
  }
}

- (void)serve {
  while (_running) {
    int client = accept(_listenFD, NULL, NULL);
    if (client < 0) {
      if (errno == EINTR) {
        continue;
      }
      break;
    }

    int one = 1;
    setsockopt(client, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof(one));

    dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_DEFAULT, 0), ^{
      @autoreleasepool {
        [self handleClient:client];
      }
      close(client);
    });
  }
}

- (void)handleClient:(int)client {
  NSMutableData *request = [NSMutableData data];
  NSData *terminator = [@"\r\n\r\n" dataUsingEncoding:NSUTF8StringEncoding];
  char chunk[4096];

  while (request.length < 16384) {
    ssize_t n = recv(client, chunk, sizeof(chunk), 0);
    if (n < 0) {
      if (errno == EINTR) {
        continue;
      }
      return;
    }
    if (n == 0) {
      break;
    }
    [request appendBytes:chunk length:(NSUInteger)n];
    NSRange found = [request rangeOfData:terminator options:0 range:NSMakeRange(0, request.length)];
    if (found.location != NSNotFound) {
      break;
    }
  }

  if (request.length == 0) {
    return;
  }

  NSRange headerEnd = [request rangeOfData:terminator options:0 range:NSMakeRange(0, request.length)];
  if (headerEnd.location == NSNotFound) {
    [self respond:client status:400 type:@"text/plain; charset=utf-8" body:[@"Bad Request" dataUsingEncoding:NSUTF8StringEncoding] head:NO];
    return;
  }

  NSString *headText = [[NSString alloc] initWithData:request encoding:NSUTF8StringEncoding];
  if (headText == nil) {
    [self respond:client status:400 type:@"text/plain; charset=utf-8" body:[@"Bad Request" dataUsingEncoding:NSUTF8StringEncoding] head:NO];
    return;
  }

  NSString *requestLine = [[headText componentsSeparatedByString:@"\r\n"] firstObject];
  char method[16] = {0};
  char rawPath[2048] = {0};
  if (sscanf([requestLine UTF8String], "%15s %2047s", method, rawPath) != 2) {
    [self respond:client status:400 type:@"text/plain; charset=utf-8" body:[@"Bad Request" dataUsingEncoding:NSUTF8StringEncoding] head:NO];
    return;
  }

  BOOL head = strcmp(method, "HEAD") == 0;
  if (strcmp(method, "GET") != 0 && !head) {
    [self respond:client status:405 type:@"text/plain; charset=utf-8" body:[@"Method Not Allowed" dataUsingEncoding:NSUTF8StringEncoding] head:NO];
    return;
  }

  char *query = strchr(rawPath, '?');
  if (query != NULL) {
    *query = 0;
  }

  NSString *path = [NSString stringWithUTF8String:rawPath];
  path = [path stringByRemovingPercentEncoding];
  if (path.length == 0 || [path isEqualToString:@"/"]) {
    path = @"/index.html";
  }
  if ([path rangeOfString:@".."].location != NSNotFound) {
    [self respond:client status:403 type:@"text/plain; charset=utf-8" body:[@"Forbidden" dataUsingEncoding:NSUTF8StringEncoding] head:NO];
    return;
  }
  if ([path hasPrefix:@"/"]) {
    path = [path substringFromIndex:1];
  }

  NSString *root = [[NSBundle mainBundle] pathForResource:@"www" ofType:nil];
  if (root == nil) {
    [self respond:client status:500 type:@"text/plain; charset=utf-8" body:[@"Missing web bundle" dataUsingEncoding:NSUTF8StringEncoding] head:NO];
    return;
  }

  NSString *file = [root stringByAppendingPathComponent:path];
  BOOL isDirectory = NO;
  if ([[NSFileManager defaultManager] fileExistsAtPath:file isDirectory:&isDirectory] && isDirectory) {
    file = [file stringByAppendingPathComponent:@"index.html"];
  }

  NSData *data = [NSData dataWithContentsOfFile:file];
  if (data == nil) {
    [self respond:client status:404 type:@"text/plain; charset=utf-8" body:[@"Not Found" dataUsingEncoding:NSUTF8StringEncoding] head:head];
    return;
  }

  [self respond:client status:200 type:[self mimeTypeForPath:file] body:data head:head];
}

- (void)respond:(int)client status:(NSInteger)status type:(NSString *)type body:(NSData *)body head:(BOOL)head {
  const char *reason = "OK";
  if (status == 400) {
    reason = "Bad Request";
  } else if (status == 403) {
    reason = "Forbidden";
  } else if (status == 404) {
    reason = "Not Found";
  } else if (status == 405) {
    reason = "Method Not Allowed";
  } else if (status == 500) {
    reason = "Internal Server Error";
  }

  NSString *header = [NSString stringWithFormat:
    @"HTTP/1.1 %ld %s\r\n"
     "Content-Type: %@\r\n"
     "Content-Length: %lu\r\n"
     "Cache-Control: no-cache\r\n"
     "X-Content-Type-Options: nosniff\r\n"
     "Access-Control-Allow-Origin: *\r\n"
     "Cross-Origin-Opener-Policy: same-origin\r\n"
     "Cross-Origin-Embedder-Policy: require-corp\r\n"
     "Cross-Origin-Resource-Policy: same-origin\r\n"
     "Connection: close\r\n"
     "\r\n",
    (long)status, reason, type, (unsigned long)body.length];

  NSMutableData *response = [NSMutableData data];
  [response appendData:[header dataUsingEncoding:NSUTF8StringEncoding]];
  if (!head && body.length > 0) {
    [response appendData:body];
  }
  [self sendAll:client data:response];
}

- (void)sendAll:(int)client data:(NSData *)data {
  const uint8_t *bytes = (const uint8_t *)data.bytes;
  NSUInteger total = data.length;
  NSUInteger sent = 0;
  while (sent < total) {
    ssize_t n = send(client, bytes + sent, (size_t)(total - sent), 0);
    if (n <= 0) {
      if (n < 0 && errno == EINTR) {
        continue;
      }
      break;
    }
    sent += (NSUInteger)n;
  }
}

- (NSString *)mimeTypeForPath:(NSString *)path {
  NSString *ext = [[path pathExtension] lowercaseString];
  if ([ext isEqualToString:@"html"] || [ext isEqualToString:@"htm"]) {
    return @"text/html; charset=utf-8";
  }
  if ([ext isEqualToString:@"js"] || [ext isEqualToString:@"mjs"]) {
    return @"text/javascript; charset=utf-8";
  }
  if ([ext isEqualToString:@"css"]) {
    return @"text/css; charset=utf-8";
  }
  if ([ext isEqualToString:@"json"]) {
    return @"application/json; charset=utf-8";
  }
  if ([ext isEqualToString:@"webmanifest"]) {
    return @"application/manifest+json; charset=utf-8";
  }
  if ([ext isEqualToString:@"wasm"]) {
    return @"application/wasm";
  }
  if ([ext isEqualToString:@"png"]) {
    return @"image/png";
  }
  if ([ext isEqualToString:@"jpg"] || [ext isEqualToString:@"jpeg"]) {
    return @"image/jpeg";
  }
  if ([ext isEqualToString:@"svg"]) {
    return @"image/svg+xml";
  }
  if ([ext isEqualToString:@"webp"]) {
    return @"image/webp";
  }
  if ([ext isEqualToString:@"woff2"]) {
    return @"font/woff2";
  }
  if ([ext isEqualToString:@"woff"]) {
    return @"font/woff";
  }
  if ([ext isEqualToString:@"ttf"]) {
    return @"font/ttf";
  }
  if ([ext isEqualToString:@"otf"]) {
    return @"font/otf";
  }
  if ([ext isEqualToString:@"ico"]) {
    return @"image/x-icon";
  }
  if ([ext isEqualToString:@"txt"]) {
    return @"text/plain; charset=utf-8";
  }
  if ([ext isEqualToString:@"xml"]) {
    return @"application/xml";
  }
  if ([ext isEqualToString:@"pdf"]) {
    return @"application/pdf";
  }
  return @"application/octet-stream";
}

@end

@interface RootViewController : UIViewController <WKNavigationDelegate>
@property(nonatomic, strong) WKWebView *webView;
@property(nonatomic, strong) UILabel *errorLabel;
@property(nonatomic, strong) AppHTTPServer *server;
@end

@implementation RootViewController

- (void)loadView {
  UIView *view = [[UIView alloc] initWithFrame:[UIScreen mainScreen].bounds];
  view.backgroundColor = [UIColor colorWithRed:0.07 green:0.06 blue:0.05 alpha:1.0];
  self.view = view;
}

- (void)viewDidLoad {
  [super viewDidLoad];

  WKWebViewConfiguration *configuration = [[WKWebViewConfiguration alloc] init];
  configuration.allowsInlineMediaPlayback = YES;

  self.webView = [[WKWebView alloc] initWithFrame:self.view.bounds configuration:configuration];
  self.webView.navigationDelegate = self;
  self.webView.backgroundColor = [UIColor colorWithRed:0.07 green:0.06 blue:0.05 alpha:1.0];
  [self.view addSubview:self.webView];

  self.errorLabel = [[UILabel alloc] initWithFrame:self.view.bounds];
  self.errorLabel.textColor = [UIColor whiteColor];
  self.errorLabel.numberOfLines = 0;
  self.errorLabel.textAlignment = NSTextAlignmentCenter;
  self.errorLabel.hidden = YES;
  [self.view addSubview:self.errorLabel];

  self.server = [[AppHTTPServer alloc] init];
  if (![self.server start]) {
    self.errorLabel.text = @"LocalMind failed to start its local web server.";
    self.errorLabel.hidden = NO;
    return;
  }

  NSLog(@"LocalMind serving on http://127.0.0.1:%ld/", (long)self.server.port);
  NSURL *url = [NSURL URLWithString:[NSString stringWithFormat:@"http://127.0.0.1:%ld/index.html", (long)self.server.port]];
  [self.webView loadRequest:[NSURLRequest requestWithURL:url]];
}

- (void)viewDidLayoutSubviews {
  [super viewDidLayoutSubviews];
  self.webView.frame = self.view.bounds;
  self.errorLabel.frame = self.view.bounds;
}

- (UIStatusBarStyle)preferredStatusBarStyle {
  return UIStatusBarStyleLightContent;
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
  self.errorLabel.hidden = YES;
  NSLog(@"LocalMind loaded");
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
  NSLog(@"LocalMind navigation failed: %@", error);
  self.errorLabel.text = [NSString stringWithFormat:@"LocalMind failed to load\n%@", error.localizedDescription];
  self.errorLabel.hidden = NO;
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
  NSLog(@"LocalMind provisional navigation failed: %@", error);
  self.errorLabel.text = [NSString stringWithFormat:@"LocalMind failed to load\n%@", error.localizedDescription];
  self.errorLabel.hidden = NO;
}

@end

@interface AppDelegate : UIResponder <UIApplicationDelegate>
@property(nonatomic, strong) UIWindow *window;
@end

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
  self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
  RootViewController *root = [[RootViewController alloc] init];
  self.window.rootViewController = root;
  [self.window makeKeyAndVisible];
  return YES;
}

@end

int main(int argc, char *argv[]) {
  @autoreleasepool {
    return UIApplicationMain(argc, argv, nil, @"AppDelegate");
  }
}
